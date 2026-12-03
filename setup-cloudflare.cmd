@echo off
setlocal
cd /d "%~dp0"

echo LOTTERYSAMBAD.HELP - Cloudflare Pages setup
echo.

where py >nul 2>nul
if %errorlevel%==0 (
  py -3 scripts\setup_cloudflare_secrets.py %*
) else (
  python scripts\setup_cloudflare_secrets.py %*
)

echo.
pause
