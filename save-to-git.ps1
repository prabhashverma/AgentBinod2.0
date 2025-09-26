# PowerShell script to save progress to Git
Write-Host "🚀 Saving progress to Git..." -ForegroundColor Green

Write-Host "`n📋 Checking Git status..." -ForegroundColor Yellow
git status

Write-Host "`n📦 Adding all files..." -ForegroundColor Yellow
git add .

Write-Host "`n💾 Committing changes..." -ForegroundColor Yellow
git commit -m "Add BrowserBase integration and Ollama setup

- Added BrowserBase API key: bb_live_Ik3SPoNO1HA3FVFkVipri0-FsZE
- Updated AI agent to use Gemma3 model  
- Created comprehensive test suite for BrowserBase
- Added Ollama connection diagnostics
- Fixed CORS issues for browser extension
- Enhanced web automation capabilities
- Added test files for debugging connections"

Write-Host "`n📤 Pushing to remote repository..." -ForegroundColor Yellow
git push

Write-Host "`n✅ Git operations completed!" -ForegroundColor Green
Write-Host "`nPress any key to continue..." -ForegroundColor Magenta
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

