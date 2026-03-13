@echo off
echo ===================================================
echo   INSTALADOR E INICIALIZADOR - GESTÃO JURÍDICA
echo ===================================================
echo.
echo Verificando Node.js...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERRO] Node.js nao encontrado! Por favor, instale o Node.js em https://nodejs.org/
    pause
    exit
)

if not exist "node_modules" (
    echo Instalando dependencias (isso pode levar alguns minutos)...
    call npm install
)

echo.
echo Iniciando o aplicativo...
echo O sistema abrira em seu navegador em instantes.
echo.
start http://localhost:3000
call npm run dev
pause
