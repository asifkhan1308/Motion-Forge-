@echo off
rem Removes MotionForge for After Effects (your Windows user only). Double-click to run.
setlocal
if not exist "%~dp0install-windows.ps1" (
  echo install-windows.ps1 is not next to this file.
  echo If you opened the zip without extracting it, right-click the zip, choose Extract All, and run this again from the extracted folder.
  echo.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-windows.ps1" -Uninstall %*
set "MF_CODE=%ERRORLEVEL%"
echo.
pause
exit /b %MF_CODE%
