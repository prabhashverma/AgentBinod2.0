# PowerShell script to restart Ollama with CORS enabled
# Run this script to fix CORS issues with your browser extension

Write-Host "🔄 Restarting Ollama with CORS enabled..." -ForegroundColor Yellow

# Kill any existing Ollama processes
Write-Host "Stopping existing Ollama processes..." -ForegroundColor Red
try {
    Get-Process -Name "ollama" -ErrorAction SilentlyContinue | Stop-Process -Force
    Write-Host "✅ Ollama processes stopped" -ForegroundColor Green
} catch {
    Write-Host "ℹ️ No existing Ollama processes found" -ForegroundColor Blue
}

# Wait a moment for processes to fully stop
Start-Sleep -Seconds 2

# Set environment variables for CORS
Write-Host "Setting CORS environment variables..." -ForegroundColor Yellow
$env:OLLAMA_ORIGINS = "*"
$env:OLLAMA_HOST = "0.0.0.0:11434"

Write-Host "Environment variables set:" -ForegroundColor Green
Write-Host "  OLLAMA_ORIGINS = $env:OLLAMA_ORIGINS" -ForegroundColor Cyan
Write-Host "  OLLAMA_HOST = $env:OLLAMA_HOST" -ForegroundColor Cyan

# Start Ollama server
Write-Host "Starting Ollama server..." -ForegroundColor Yellow
Write-Host "This will run in the background. Press Ctrl+C to stop." -ForegroundColor Magenta

# Start Ollama in the background
Start-Process -FilePath "ollama" -ArgumentList "serve" -NoNewWindow

# Wait a moment for Ollama to start
Start-Sleep -Seconds 3

# Test the connection
Write-Host "Testing Ollama connection..." -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -Method GET
    Write-Host "✅ Ollama is running successfully!" -ForegroundColor Green
    Write-Host "Available models: $($response -join ', ')" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Ollama connection test failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Please check if Ollama is installed and running" -ForegroundColor Yellow
}

Write-Host "`n🎯 Next steps:" -ForegroundColor Yellow
Write-Host "1. Open test-ollama-connection.html in your browser" -ForegroundColor White
Write-Host "2. Run the connection tests" -ForegroundColor White
Write-Host "3. Check your browser extension" -ForegroundColor White

Write-Host "`nPress any key to exit..." -ForegroundColor Magenta
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

