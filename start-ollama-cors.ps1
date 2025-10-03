# Start Ollama with CORS enabled
# This script ensures Ollama is running with proper CORS settings

Write-Host "🚀 Starting Ollama with CORS enabled..." -ForegroundColor Green

# Check if Ollama is already running
try {
    $response = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -Method GET -TimeoutSec 5
    Write-Host "✅ Ollama is already running!" -ForegroundColor Green
    Write-Host "📊 Available models: $($response.models.Count)" -ForegroundColor Cyan
    
    # Check if CORS is working
    Write-Host "🔧 Testing CORS..." -ForegroundColor Yellow
    try {
        $corsTest = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -Method GET -Headers @{"Origin" = "http://localhost"}
        Write-Host "✅ CORS is working!" -ForegroundColor Green
    } catch {
        Write-Host "⚠️ CORS might not be properly configured" -ForegroundColor Yellow
        Write-Host "💡 You may need to restart Ollama with: OLLAMA_ORIGINS=* ollama serve" -ForegroundColor Cyan
    }
    
    exit 0
} catch {
    Write-Host "❌ Ollama is not running or not accessible" -ForegroundColor Red
}

# Kill any existing Ollama processes
Write-Host "🔄 Stopping any existing Ollama processes..." -ForegroundColor Yellow
try {
    Get-Process -Name "ollama" -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Seconds 2
} catch {
    # Ignore errors if no processes found
}

# Set CORS environment variable and start Ollama
Write-Host "🌐 Setting CORS environment variable..." -ForegroundColor Yellow
$env:OLLAMA_ORIGINS = "*"

Write-Host "🚀 Starting Ollama server..." -ForegroundColor Green
Write-Host "📝 CORS Origins: $env:OLLAMA_ORIGINS" -ForegroundColor Cyan

# Start Ollama in the background
Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden

# Wait for Ollama to start
Write-Host "⏳ Waiting for Ollama to start..." -ForegroundColor Yellow
$maxAttempts = 30
$attempt = 0

do {
    Start-Sleep -Seconds 2
    $attempt++
    
    try {
        $response = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -Method GET -TimeoutSec 5
        Write-Host "✅ Ollama started successfully!" -ForegroundColor Green
        Write-Host "📊 Available models: $($response.models.Count)" -ForegroundColor Cyan
        
        foreach ($model in $response.models) {
            Write-Host "  🤖 $($model.name)" -ForegroundColor Cyan
        }
        
        Write-Host "" -ForegroundColor White
        Write-Host "🎉 Ollama is ready for browser automation!" -ForegroundColor Green
        Write-Host "🌐 CORS is enabled for all origins" -ForegroundColor Green
        Write-Host "🔗 API available at: http://localhost:11434" -ForegroundColor Cyan
        
        exit 0
    } catch {
        Write-Host "⏳ Attempt $attempt/$maxAttempts - Waiting for Ollama..." -ForegroundColor Yellow
    }
} while ($attempt -lt $maxAttempts)

Write-Host "❌ Failed to start Ollama after $maxAttempts attempts" -ForegroundColor Red
Write-Host "💡 Try running manually: OLLAMA_ORIGINS=* ollama serve" -ForegroundColor Cyan
exit 1
