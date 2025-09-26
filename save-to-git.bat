@echo off
echo 🚀 Saving progress to Git...

echo.
echo 📋 Checking Git status...
git status

echo.
echo 📦 Adding all files...
git add .

echo.
echo 💾 Committing changes...
git commit -m "Add BrowserBase integration and Ollama setup

- Added BrowserBase API key: bb_live_Ik3SPoNO1HA3FVFkVipri0-FsZE
- Updated AI agent to use Gemma3 model
- Created comprehensive test suite for BrowserBase
- Added Ollama connection diagnostics
- Fixed CORS issues for browser extension
- Enhanced web automation capabilities
- Added test files for debugging connections"

echo.
echo 📤 Pushing to remote repository...
git push

echo.
echo ✅ Git operations completed!
echo.
pause

