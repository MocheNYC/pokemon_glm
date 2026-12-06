@echo off
REM 一键启动宝可梦：翠绿之约
cd /d "%~dp0"
echo [start] starting server on port 8080 ...
start "" http://localhost:8080
node server.js 8080
