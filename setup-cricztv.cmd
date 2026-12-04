@echo off
setlocal
cd /d "%~dp0"

echo LOTTERYSAMBAD.HELP - cPanel FTP setup
echo.
echo FTP user : deploy@lotterysambad.help
echo FTP hosts: s24, s25, s27 (hosting-manage.com)
echo.
echo Enter the FTP password when prompted. It is hidden and is not saved to disk.
echo.

where py >nul 2>nul
if %errorlevel%==0 (
  py -3 scripts\setup_ftp_secrets.py ^
    --hosts "s24.hosting-manage.com,s25.hosting-manage.com,s27.hosting-manage.com,46.4.103.253,46.4.122.246,46.4.122.230" ^
    --username "deploy@lotterysambad.help" ^
    --directory "./" ^
    --port 21 ^
    --protocol auto ^
    --trigger
) else (
  python scripts\setup_ftp_secrets.py ^
    --hosts "s24.hosting-manage.com,s25.hosting-manage.com,s27.hosting-manage.com,46.4.103.253,46.4.122.246,46.4.122.230" ^
    --username "deploy@lotterysambad.help" ^
    --directory "./" ^
    --port 21 ^
    --protocol auto ^
    --trigger
)

echo.
pause
