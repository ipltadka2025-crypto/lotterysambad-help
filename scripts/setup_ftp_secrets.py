#!/usr/bin/env python3
"""One-time cPanel FTP setup for the GitHub Actions deploy workflow.

The script:
  1. asks for the FTP host, username, password and server directory;
  2. tests the FTP/FTPS connection;
  3. stores FTP_SERVER, FTP_USERNAME, FTP_PASSWORD and FTP_SERVER_DIR as
     encrypted GitHub Actions secrets;
  4. stores FTP_PROTOCOL, FTP_SECURITY and FTP_PORT as repository variables;
  5. optionally starts the "Refresh results and deploy" workflow.

The FTP password is read with getpass, sent only to GitHub over HTTPS and is
never written to disk or printed.

Requirements: Python 3.9+ and PyNaCl (pip install pynacl).
"""

from __future__ import annotations

import argparse
import base64
import getpass
import json
import os
import re
import ssl
import subprocess
import sys
import urllib.error
import urllib.request
from typing import Any, NoReturn

try:
    from nacl import encoding, public
except ImportError:
    print("PyNaCl is required. Install it with: python -m pip install pynacl")
    raise SystemExit(1)

API = "https://api.github.com"
WORKFLOW = "refresh.yml"
SECRET_NAMES = ("FTP_SERVER", "FTP_USERNAME", "FTP_PASSWORD", "FTP_SERVER_DIR")


class FtpConnectionError(Exception):
    """Raised when an FTP host cannot be reached or logged in to."""


def die(message: str) -> NoReturn:
    print(f"\nERROR: {message}")
    raise SystemExit(1)


def normalise_host(value: str) -> str:
    value = value.strip()
    value = re.sub(r"^[a-z]+://", "", value, flags=re.I)
    value = value.rstrip("/")
    if "/" in value:
        die("FTP host must be only the hostname or IP, without a path.")
    return value


def normalise_dir(value: str) -> str:
    value = value.strip() or "./"
    if not value.endswith("/"):
        value += "/"
    return value


def git_remote_repo() -> str | None:
    try:
        url = subprocess.check_output(
            ["git", "remote", "get-url", "origin"],
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=15,
        ).strip()
    except (subprocess.SubprocessError, OSError):
        return None

    match = re.search(r"github\.com[:/]([^/]+)/([^/]+?)(?:\.git)?$", url, re.I)
    if not match:
        return None
    return f"{match.group(1)}/{match.group(2)}"


def github_token() -> str:
    env_token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if env_token:
        return env_token.strip()

    env = dict(os.environ)
    env["GIT_TERMINAL_PROMPT"] = "0"
    try:
        result = subprocess.run(
            ["git", "credential", "fill"],
            input="protocol=https\nhost=github.com\n\n",
            text=True,
            capture_output=True,
            timeout=30,
            env=env,
        )
    except (subprocess.SubprocessError, OSError) as exc:
        die(f"Could not read the GitHub credential: {exc}")

    if result.returncode != 0:
        die(
            "GitHub login not found. Run `git push` once, or set GITHUB_TOKEN "
            "with repo + workflow permissions."
        )

    for line in result.stdout.splitlines():
        if line.startswith("password="):
            token = line.split("=", 1)[1].strip()
            if token:
                return token
    die("GitHub credential did not contain a token.")


def api(
    method: str,
    path: str,
    token: str,
    payload: dict[str, Any] | None = None,
) -> Any:
    data = None
    headers = {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {token}",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "lotterysambad-deploy-setup",
    }
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    request = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            body = response.read()
            return json.loads(body) if body else None
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "replace")
        try:
            detail = json.loads(body).get("message", body)
        except json.JSONDecodeError:
            detail = body
        die(f"GitHub API {method} {path} failed ({exc.code}): {detail}")
    except urllib.error.URLError as exc:
        die(f"GitHub API request failed: {exc.reason}")


def encrypt_secret(public_key: str, value: str) -> str:
    key = public.PublicKey(public_key.encode("ascii"), encoding.Base64Encoder)
    sealed = public.SealedBox(key)
    encrypted = sealed.encrypt(value.encode("utf-8"))
    return base64.b64encode(encrypted).decode("ascii")


def set_secret(repo: str, token: str, name: str, value: str, key_id: str, key: str) -> None:
    api(
        "PUT",
        f"/repos/{repo}/actions/secrets/{name}",
        token,
        {"encrypted_value": encrypt_secret(key, value), "key_id": key_id},
    )
    print(f"  secret set: {name}")


def set_variable(repo: str, token: str, name: str, value: str) -> None:
    variables = api("GET", f"/repos/{repo}/actions/variables", token) or {}
    exists = any(item.get("name") == name for item in variables.get("variables", []))
    if exists:
        api("PATCH", f"/repos/{repo}/actions/variables/{name}", token, {"name": name, "value": value})
    else:
        api("POST", f"/repos/{repo}/actions/variables", token, {"name": name, "value": value})
    print(f"  variable set: {name}={value}")


def ftp_test(
    host: str,
    port: int,
    username: str,
    password: str,
    directory: str,
    protocol: str,
) -> list[str]:
    """Open a connection and list the target directory.

    The protocol names match the FTP-Deploy-Action exactly:

    ``ftp``          plain FTP, no encryption.
    ``ftps``         explicit FTPS: ``AUTH TLS`` on the normal port (21).
    ``ftps-legacy``  implicit FTPS: the socket is wrapped before the
                     greeting, normally on port 990.

    ``ftplib.FTP_TLS`` performs the explicit variant: it sends ``AUTH TLS``
    from ``login()`` before the credentials, so USER and PASS never travel
    in clear text. The implicit variant has to wrap the socket by hand
    before the server sends its greeting.

    ``PROT P`` is best effort. The deploy action never sends it, so a host
    that refuses it must not be treated as a failed FTPS connection.
    """

    import ftplib
    import socket

    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE

    ftp: ftplib.FTP
    if protocol == "ftps":
        # Explicit TLS: plain connect, then AUTH TLS inside login().
        ftp = ftplib.FTP_TLS(context=context)
        ftp.connect(host, port, timeout=10)
        ftp.login(username, password)
    elif protocol == "ftps-legacy":
        # Implicit TLS: wrap the socket before the server greets us.
        ftp = ftplib.FTP_TLS(context=context)
        raw = socket.create_connection((host, port), timeout=10)
        raw.settimeout(10)
        ftp.host = host
        ftp.port = port
        ftp.sock = context.wrap_socket(raw, server_hostname=host)
        # connect() normally sets these; it is bypassed on purpose here.
        ftp.af = ftp.sock.family
        ftp.file = ftp.sock.makefile("r", encoding=ftp.encoding)
        ftp.welcome = ftp.getresp()
        # The socket is already a TLS socket, so login() skips AUTH TLS.
        ftp.login(username, password)
    else:
        ftp = ftplib.FTP()
        ftp.connect(host, port, timeout=10)
        ftp.login(username, password)

    if protocol != "ftp":
        try:
            ftp.prot_p()
        except Exception:
            # Control channel stays encrypted even when the data channel
            # cannot be protected.
            pass

    try:
        ftp.cwd(directory)
        listing = ftp.nlst()[:10]
        return [item.rsplit("/", 1)[-1] for item in listing]
    finally:
        try:
            ftp.quit()
        except Exception:
            ftp.close()


def choose_connection(
    host: str,
    username: str,
    password: str,
    directory: str,
    protocol: str,
    port: int | None,
) -> tuple[str, int, list[str]]:
    candidates: list[tuple[str, int]]
    if protocol == "auto":
        # Prefer explicit TLS on the normal port, then implicit TLS on the
        # legacy port, and only fall back to plain FTP when the host offers
        # no encrypted mode at all.
        candidates = [
            ("ftps", port or 21),
            ("ftps-legacy", 990 if port is None else port),
            ("ftp", port or 21),
        ]
    else:
        candidates = [(protocol, port or 21)]

    errors: list[str] = []
    for candidate_protocol, candidate_port in candidates:
        try:
            listing = ftp_test(
                host,
                candidate_port,
                username,
                password,
                directory,
                candidate_protocol,
            )
            return candidate_protocol, candidate_port, listing
        except Exception as exc:
            errors.append(f"{candidate_protocol}:{candidate_port} -> {exc}")

    raise FtpConnectionError("\n  ".join(errors))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", help="GitHub repository as owner/name (default: origin)")
    parser.add_argument("--trigger", action="store_true", help="start a deploy run after saving secrets")
    parser.add_argument("--no-trigger", action="store_true", help="do not start a deploy run")
    parser.add_argument(
        "--protocol",
        choices=("auto", "ftps", "ftps-legacy", "ftp"),
        default="auto",
        help="ftps = explicit TLS (AUTH TLS), ftps-legacy = implicit TLS, ftp = plain",
    )
    parser.add_argument("--port", type=int, help="FTP port (default: 21)")
    parser.add_argument("--host", help="FTP hostname or IP (skip the host prompt)")
    parser.add_argument(
        "--hosts",
        help="Comma-separated FTP host candidates; the first working host is used",
    )
    parser.add_argument("--username", help="FTP username (skip the username prompt)")
    parser.add_argument("--directory", help="FTP server directory, e.g. ./ (skip the prompt)")
    args = parser.parse_args()

    repo = args.repo or git_remote_repo()
    if not repo:
        die("Could not detect the GitHub repository. Pass --repo owner/name.")

    print("LOTTERYSAMBAD.HELP - one-time cPanel deploy setup")
    print(f"Repository: {repo}\n")

    candidate_hosts: list[str] = []
    if args.hosts:
        candidate_hosts = [
            normalise_host(item) for item in args.hosts.split(",") if item.strip()
        ]
    elif args.host:
        candidate_hosts = [normalise_host(args.host)]
    else:
        candidate_hosts = [normalise_host(input("FTP host (hostname or IP): "))]
    candidate_hosts = [item for item in candidate_hosts if item]
    if not candidate_hosts:
        die("FTP host is required.")
    host = candidate_hosts[0]
    username = (args.username or input("FTP username: ")).strip()
    if not username:
        die("FTP username is required.")
    password = os.environ.get("FTP_PASSWORD") or getpass.getpass("FTP password (hidden): ")
    if not password:
        die("FTP password is required.")
    directory = normalise_dir(args.directory) if args.directory is not None else normalise_dir(input("FTP server directory [./]: "))
    port = args.port
    if port is None:
        raw_port = input("FTP port [21]: ").strip()
        port = int(raw_port) if raw_port else 21

    print("\nTesting the FTP connection...")
    if len(candidate_hosts) == 1:
        try:
            protocol, port, listing = choose_connection(
                host, username, password, directory, args.protocol, port
            )
        except FtpConnectionError as exc:
            die(
                "FTP connection test failed. Check the host, username, password, "
                f"port and server directory.\n  {exc}"
            )
    else:
        protocol = ""
        listing = []
        failures: list[str] = []
        for candidate in candidate_hosts:
            print(f"  trying {candidate} ...")
            try:
                candidate_protocol, candidate_port, candidate_listing = choose_connection(
                    candidate, username, password, directory, args.protocol, port
                )
            except FtpConnectionError as exc:
                failures.append(f"{candidate}: {exc}")
                print("    failed")
                continue
            host = candidate
            protocol = candidate_protocol
            port = candidate_port
            listing = candidate_listing
            print(f"    connected with {protocol} on port {port}")
            break
        if not protocol:
            details = "\n".join(failures)
            die(
                "FTP connection test failed on every candidate host. Check the "
                f"username, password and server directory.\n{details}"
            )
    print(f"Connected with {protocol} on port {port}; directory: {directory}")
    if listing:
        print("First entries: " + ", ".join(listing[:8]))
    else:
        print("Directory is empty.")

    token = github_token()
    me = api("GET", "/user", token)
    print(f"GitHub login: {me['login']}")

    key_data = api("GET", f"/repos/{repo}/actions/secrets/public-key", token)
    key_id = key_data["key_id"]
    key = key_data["key"]

    print("\nSaving GitHub Actions configuration...")
    set_secret(repo, token, "FTP_SERVER", host, key_id, key)
    set_secret(repo, token, "FTP_USERNAME", username, key_id, key)
    set_secret(repo, token, "FTP_PASSWORD", password, key_id, key)
    set_secret(repo, token, "FTP_SERVER_DIR", directory, key_id, key)

    set_variable(repo, token, "FTP_PROTOCOL", protocol)
    set_variable(repo, token, "FTP_SECURITY", "loose")
    set_variable(repo, token, "FTP_PORT", str(port))

    should_trigger = args.trigger or not args.no_trigger
    if should_trigger:
        api(
            "POST",
            f"/repos/{repo}/actions/workflows/{WORKFLOW}/dispatches",
            token,
            {"ref": "main", "inputs": {"force": "true"}},
        )
        print("\nDeploy workflow started.")
    else:
        print("\nSecrets saved. Start the workflow from the Actions tab when ready.")

    print(f"Actions: https://github.com/{repo}/actions")
    print("After this run, daily refresh and deploy are fully automatic.")


if __name__ == "__main__":
    main()
