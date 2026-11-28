@echo off
setlocal
title Automazoon Mobile

set "NODE_PORTATIL=%~dp0..\runtime\nodejs\node.exe"

if exist "%NODE_PORTATIL%" (
    "%NODE_PORTATIL%" "%~dp0servidor-local.js"
    goto :fim
)

where node >nul 2>&1
if not errorlevel 1 (
    node "%~dp0servidor-local.js"
    goto :fim
)

echo ERRO: Node.js nao encontrado.
echo Coloque a pasta app-mobile dentro da pasta principal do Automazoon.
pause

:fim
endlocal
