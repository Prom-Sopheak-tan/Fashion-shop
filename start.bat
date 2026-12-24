@echo off
echo Starting Fashion Store...

echo [1/2] Starting MySQL-backed API...
start "API Server" cmd /k "cd /d C:\Prom Sopheak\Flutter\Online-store.github.io\server && node index.js"

timeout /t 2 /nobreak >nul

echo [2/2] Starting Frontend...
start "Frontend" cmd /k "cd /d C:\Prom Sopheak\Flutter\Online-store.github.io && npm run dev"

echo.
echo Done! Open: http://localhost:5173/Online-store.github.io/
echo Admin:      http://localhost:5173/Online-store.github.io/#/admin/login
pause
