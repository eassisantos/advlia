@echo off
rem Instala ou atualiza o ADV no Windows (WSL2 + Alpine + Docker). Clique duas vezes.
rem Para so conferir o que ja esta instalado: Instalar-ADV.cmd -SoValidar
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows\instalar-adv.ps1" %*
