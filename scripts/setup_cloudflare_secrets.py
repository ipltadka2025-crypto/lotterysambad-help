#!/usr/bin/env python3
"""One-time Cloudflare Pages setup for the GitHub Actions deploy workflow.

The script:
  1. asks for a Cloudflare API token and account ID;
  2. verifies the token and creates the Pages project if needed;
  3. stores CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID as encrypted
     GitHub Actions secrets;
  4. stores CLOUDFLARE_PROJECT_NAME as a repository variable;
  5. optionally starts the "Refresh results and deploy" workflow.

The token is read with getpass, sent only to Cloudflare and GitHub over HTTPS,
and is never written to disk or printed.

Recommended token permissions:
  Account -> Cloudflare Pages -> Edit
  (some dashboards call this "Pages" or "Workers & Pages", and "Write")
  Account -> Account Settings -> Read   (optional; only to list accounts)

If the account cannot be listed, the script asks for the 32-character account
ID instead.

Requirements: Python 3.10+ and PyNaCl (pip install pynacl).
"""

from __future__ import annotations

import argparse
import getpass
import json
import re
import sys
import urllib.error
import urllib.request
from typing import Any

try:
    import nacl  # noqa: F401  (checked here for a clearer error message)
except ImportError:
    print("PyNaCl is required. Install it with: python -m pip install pynacl")
    raise SystemExit(1)

from setup_ftp_secrets import (  # noqa: E402  (same scripts directory)
    api,
    die,
    encrypt_secret,
    git_remote_repo,
    github_token,
)

CF_API = "https://api.cloudflare.com/client/v4"
WORKFLOW = "refresh.yml"


def cf_api(
    method: str,
    path: str,
    token: str,
    payload: dict[str, Any] | None = None,
    *,
    allow_404: bool = False,
) -> Any:
    data = None
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "User-Agent": "lotterysambad-cloudflare-setup",
    }
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")

    request = urllib.request.Request(CF_API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            body = response.read()
            result = json.loads(body) if body else {}
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "replace")
        if allow_404 and exc.code == 404:
            return None
        try:
            parsed = json.loads(body)
            errors = parsed.get("errors") or []
            detail = "; ".join(
                f"{item.get('code', '')}: {item.get('message', '')}".strip()
                for item in errors
            ) or parsed.get("message") or body
        except json.JSONDecodeError:
            detail = body
        die(f"Cloudflare API {method} {path} failed ({exc.code}): {detail}")
    except urllib.error.URLError as exc:
        die(f"Cloudflare API request failed: {exc.reason}")

    if not result.get("success", True):
        errors = result.get("errors") or []
        detail = "; ".join(
            f"{item.get('code', '')}: {item.get('message', '')}".strip()
            for item in errors
        ) or "unknown error"
        die(f"Cloudflare API {method} {path} failed: {detail}")
    return result.get("result")


def choose_account(token: str, account_id: str | None) -> str:
    if account_id:
        account_id = account_id.strip()
        if not re.fullmatch(r"[0-9a-fA-F]{32}", account_id):
            die("Cloudflare account ID must be 32 hexadecimal characters.")
        return account_id

    try:
        accounts = cf_api("GET", "/accounts", token)
    except SystemExit:
        accounts = None

    if not isinstance(accounts, list) or not accounts:
        print(
            "\nCould not list Cloudflare accounts automatically (the token may "
            "lack Account Settings Read)."
        )
        entered = input("Cloudflare account ID (32 hexadecimal characters): ").strip()
        if not re.fullmatch(r"[0-9a-fA-F]{32}", entered):
            die("Cloudflare account ID must be 32 hexadecimal characters.")
        return entered

    if len(accounts) == 1:
        account = accounts[0]
        print(f"Cloudflare account: {account['name']} ({account['id']})")
        return account["id"]

    print("\nCloudflare accounts:")
    for index, account in enumerate(accounts, 1):
        print(f"  {index}. {account['name']}  {account['id']}")
    choice = input("Account number: ").strip()
    try:
        return accounts[int(choice) - 1]["id"]
    except (ValueError, IndexError):
        die("Invalid account selection.")


def ensure_project(token: str, account_id: str, project: str) -> None:
    existing = cf_api(
        "GET",
        f"/accounts/{account_id}/pages/projects/{project}",
        token,
        allow_404=True,
    )
    if existing:
        print(f"Pages project already exists: {project}")
        return

    cf_api(
        "POST",
        f"/accounts/{account_id}/pages/projects",
        token,
        {"name": project, "production_branch": "main"},
    )
    print(f"Pages project created: {project}")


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


def attach_domain(token: str, account_id: str, project: str, domain: str) -> None:
    try:
        result = cf_api(
            "POST",
            f"/accounts/{account_id}/pages/projects/{project}/domains",
            token,
            {"name": domain},
        )
    except SystemExit:
        print(
            f"\nCould not attach {domain} automatically. Open the Pages project "
            "in the Cloudflare dashboard and add it under Custom domains."
        )
        return

    status = (result or {}).get("status", "requested")
    print(f"Custom domain {domain}: {status}")
    print(
        "If Cloudflare asks for DNS changes, confirm them in the dashboard. "
        "Do not point the domain back to cPanel afterwards."
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", help="GitHub repository as owner/name (default: origin)")
    parser.add_argument("--account-id", help="Cloudflare account ID")
    parser.add_argument("--project", help="Pages project name (default: lotterysambad-help)")
    parser.add_argument("--domain", help="custom domain to request, e.g. lotterysambad.help")
    parser.add_argument("--trigger", action="store_true", help="start a deploy run after saving secrets")
    parser.add_argument("--no-trigger", action="store_true", help="do not start a deploy run")
    args = parser.parse_args()

    repo = args.repo or git_remote_repo()
    if not repo:
        die("Could not detect the GitHub repository. Pass --repo owner/name.")

    print("LOTTERYSAMBAD.HELP - one-time Cloudflare Pages setup")
    print(f"Repository: {repo}\n")

    cloudflare_token = getpass.getpass("Cloudflare API token (hidden): ")
    if not cloudflare_token:
        die("Cloudflare API token is required.")

    verify = cf_api("GET", "/user/tokens/verify", cloudflare_token)
    if not verify or verify.get("status") != "active":
        die("Cloudflare token is not active.")

    account_id = choose_account(cloudflare_token, args.account_id)
    project = (args.project or input("Pages project [lotterysambad-help]: ").strip() or "lotterysambad-help")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,61}[a-z0-9]", project):
        die("Pages project name must be 3-63 lowercase letters, digits or hyphens.")

    domain = args.domain
    if domain is None:
        raw_domain = input(
            "Custom domain [lotterysambad.help] (type - to skip): "
        ).strip()
        domain = "" if raw_domain == "-" else (raw_domain or "lotterysambad.help")

    print(f"\nCloudflare account: {account_id}")
    print(f"Pages project: {project}")
    ensure_project(cloudflare_token, account_id, project)

    token = github_token()
    me = api("GET", "/user", token)
    print(f"GitHub login: {me['login']}")

    key_data = api("GET", f"/repos/{repo}/actions/secrets/public-key", token)
    key_id = key_data["key_id"]
    key = key_data["key"]

    print("\nSaving GitHub Actions configuration...")
    set_secret(repo, token, "CLOUDFLARE_API_TOKEN", cloudflare_token, key_id, key)
    set_secret(repo, token, "CLOUDFLARE_ACCOUNT_ID", account_id, key_id, key)
    set_variable(repo, token, "CLOUDFLARE_PROJECT_NAME", project)

    if domain:
        attach_domain(cloudflare_token, account_id, project, domain)
    else:
        print(
            "\nSkipped the custom domain. Add it later in Cloudflare Pages -> "
            "your project -> Custom domains."
        )

    should_trigger = args.trigger or not args.no_trigger
    if should_trigger:
        api(
            "POST",
            f"/repos/{repo}/actions/workflows/{WORKFLOW}/dispatches",
            token,
            {"ref": "main", "inputs": {"force": "true"}},
        )
        print("\nDeploy workflow started.")

    print(f"\nPreview URL: https://{project}.pages.dev")
    print(f"Actions: https://github.com/{repo}/actions")
    print("After this run, daily refresh and deploy are fully automatic.")


if __name__ == "__main__":
    main()
