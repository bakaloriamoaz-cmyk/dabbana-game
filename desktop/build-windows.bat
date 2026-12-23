@echo off
REM Builds the El-Dabbana El-Tayyara .exe files on your own Windows PC.
REM Requires Node.js 20.19+ (https://nodejs.org). Run this file from anywhere.
setlocal
cd /d "%~dp0\.."

echo [1/4] Installing game dependencies...
call npm install || goto :fail

echo [2/4] Building the game...
call npm run build || goto :fail

echo [3/4] Preparing desktop package...
node desktop\prepare.cjs || goto :fail

echo [4/4] Building Windows executables (this can take a few minutes)...
cd desktop
call npm install || goto :fail
call npm run dist || goto :fail

echo.
echo Done! Your .exe files are in: desktop\release
explorer release
exit /b 0

:fail
echo.
echo Build failed. See the messages above.
pause
exit /b 1
