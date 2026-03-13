@echo off
setlocal
cd /d %~dp0
title Gestão Jurídica - Servidor

echo ==========================================
echo    INICIANDO SISTEMA GESTÃO JURÍDICA
echo ==========================================
echo.

:: Verifica se o Node.js esta instalado
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERRO] O Node.js nao foi encontrado no seu computador.
    echo Por favor, instale o Node.js em: https://nodejs.org/
    echo.
    pause
    exit /b
)

:: Verifica se a pasta node_modules existe
if not exist node_modules (
    echo [INFO] Instalando dependencias pela primeira vez...
    echo Isso pode levar um ou dois minutos. Por favor, aguarde.
    call npm install
    if %errorlevel% neq 0 (
        echo.
        echo [ERRO] Falha ao instalar dependencias. Verifique sua conexao com a internet.
        pause
        exit /b
    )
)

echo.
echo [OK] Tudo pronto! Iniciando o servidor...
echo O navegador abrira automaticamente em instantes.
echo.
echo [!] MANTENHA ESTA JANELA ABERTA ENQUANTO USA O SISTEMA.
echo.

:: Abre o navegador
start "" "http://localhost:3000"

:: Inicia o servidor
:: Usamos 'npm run dev' que executa 'tsx server.ts'
call npm run dev

if %errorlevel% neq 0 (
    echo.
    echo [ERRO] O servidor parou inesperadamente.
    echo Verifique se nao ha outro programa usando a porta 3000.
    pause
)

pause
