@echo off
title Carrinho Certo PWA
echo ==============================================
echo   Iniciando o servidor local Carrinho Certo...
echo ==============================================
start http://localhost:8080/
powershell -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
