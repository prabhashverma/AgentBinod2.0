@echo off
echo 🚀 Starting CORS Proxy for Ollama...
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed. Please install Node.js first.
    echo 💡 Download from: https://nodejs.org/
    pause
    exit /b 1
)

REM Install dependencies if needed
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    npm install express cors http-proxy-middleware
)

REM Start the proxy server
echo 🌐 Starting CORS proxy server on http://localhost:3000...
echo 🔗 This will proxy requests to Ollama at http://localhost:11434
echo.
node cors-proxy.js

pause
