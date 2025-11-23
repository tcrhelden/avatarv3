@echo off
:: start-avatar.bat - start the avatar app using npm (opens a new cmd window)
:: Requires Node.js and npm installed and available in PATH.

REM Change directory to the script location
cd /d "%~dp0"

REM Open a new window and run npm start (keeps window open)
start "Avatar" cmd /k "npm start"

exit /b 0