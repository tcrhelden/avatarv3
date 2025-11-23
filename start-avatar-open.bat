@echo off
:: start-avatar-open.bat - start the avatar app (exe if present, otherwise npm start)
:: Waits until http://localhost:3000 responds, then opens the default browser.

cd /d "%~dp0"

if exist "dist\avatar.exe" (
  echo Found dist\avatar.exe - starting it now...
  start "AvatarExe" "%~dp0dist\avatar.exe"
) else (
  echo No dist\avatar.exe found. Starting with npm start...
  start "Avatar" cmd /k "npm start"
)

echo Waiting for server on http://localhost:3000 ...
set /a cnt=0
:waitloop
powershell -Command "try{Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 2 | Out-Null; exit 0} catch { exit 1 }"
if exist "dist\avatar.exe" (
  echo Found dist\avatar.exe - starting it now...
  start "AvatarExe" "%~dp0dist\avatar.exe"
  set triedExe=1
) else (
  echo No dist\avatar.exe found. Starting with npm start...
  start "Avatar" cmd /k "npm start"
  set triedExe=0
)

echo Waiting for server on http://localhost:3000 ...
set /a cnt=0
set fallbackStarted=0
:waitloop
powershell -Command "try{Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 2 | Out-Null; exit 0} catch { exit 1 }"
if %errorlevel%==0 goto opened
timeout /t 1 >nul
set /a cnt+=1

REM If we've tried the exe and nothing came up after 8s, start npm as a fallback
if %cnt% GEQ 8 if "%triedExe%"=="1" if %fallbackStarted%==0 (
  echo Exe did not start the server; falling back to npm start...
  start "Avatar" cmd /k "npm start"
  set fallbackStarted=1
)

if %cnt% GEQ 30 goto giveup
goto waitloop

:opened
echo Server is up - opening browser.
start "" "http://localhost:3000"
exit /b 0

:giveup
echo Timed out waiting for server - opening browser anyway.
start "" "http://localhost:3000"
exit /b 0
