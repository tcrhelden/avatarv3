@echo off
cd /d "%~dp0"

if exist "dist\avatar.exe" (
  echo Found dist\avatar.exe - starting it now...
  start "AvatarExe" "%~dp0dist\avatar.exe"
) else (
  echo No dist\avatar.exe found. Falling back to npm start.
  start "Avatar" cmd /k "npm start"
)

exit /b 0
