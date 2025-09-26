# BrowserBase Integration Tests

This directory contains comprehensive tests for BrowserBase integration with your AI agent extension.

## 🚀 Quick Start

### 1. Simple Test (Recommended for beginners)
Open `test-browserbase-simple.html` in your browser. This provides a basic interface to test:
- ✅ Connection to BrowserBase API
- ✅ Session creation
- ✅ Navigation to web pages
- ✅ Data extraction

### 2. Full Test Suite
Open `test-browserbase.html` for the complete test interface with:
- 🔧 Configuration management
- 🔗 Connection testing
- 📱 Session management
- 🌐 Navigation testing
- 🖱️ Element interaction
- 📊 Data extraction
- 📸 Screenshot testing
- 🤖 Complex task execution

### 3. Automated Test Runner
Open `test-runner.html` for automated testing with:
- ⚡ Quick tests
- 🧪 Full test suite
- 📊 Detailed reporting
- 🧹 Automatic cleanup

## 🔑 API Key Configuration

Your BrowserBase API key is already configured: `bb_live_Ik3SPoNO1HA3FVFkVipri0-FsZE`

### To use a different API key:
1. Open any test file
2. Update the API key in the configuration section
3. Save the configuration
4. Run the tests

## 📋 Test Files

| File | Purpose | Best For |
|------|---------|----------|
| `test-browserbase-simple.html` | Basic functionality test | Quick verification |
| `test-browserbase.html` | Full feature testing | Comprehensive testing |
| `test-runner.html` | Automated testing | CI/CD integration |
| `test-browserbase.js` | Test suite library | Custom integration |

## 🧪 Test Coverage

### ✅ Connection Tests
- API authentication
- Project access
- Error handling

### ✅ Session Management
- Session creation
- Session info retrieval
- Session cleanup

### ✅ Navigation Tests
- Basic navigation
- Multiple URL testing
- Error handling

### ✅ Element Interaction
- Click actions
- Text input
- Form interaction

### ✅ Data Extraction
- CSS selector extraction
- Multiple selector support
- Data formatting

### ✅ Screenshot Tests
- Page screenshots
- Image data handling

### ✅ Complex Tasks
- Multi-step automation
- Task breakdown
- Result aggregation

## 🚨 Troubleshooting

### Common Issues

1. **"Connection failed"**
   - Check your API key
   - Verify internet connection
   - Ensure BrowserBase service is available

2. **"Session creation failed"**
   - Verify project ID is correct
   - Check API key permissions
   - Ensure project exists

3. **"Navigation failed"**
   - Check URL is valid
   - Verify session is active
   - Check for CORS issues

4. **"Extraction failed"**
   - Verify selectors are correct
   - Check if elements exist on page
   - Ensure page is fully loaded

### Debug Mode

Enable debug logging by opening browser console (F12) and running:
```javascript
localStorage.setItem('browserbase_debug', 'true');
```

## 📊 Test Results

Test results are automatically saved to localStorage and can be viewed by running:
```javascript
console.log(JSON.parse(localStorage.getItem('browserbase_test_report')));
```

## 🔧 Integration with AI Agent

To integrate BrowserBase with your AI agent:

1. **Include the browser-reasoning.js file** in your extension
2. **Initialize BrowserReasoning** in your chat panel
3. **Use for complex tasks** that require full browser control

Example:
```javascript
// In your chat-panel.js
import { BrowserReasoning } from './browser-reasoning.js';

class ChatPanel {
  constructor() {
    this.browserReasoning = new BrowserReasoning();
    this.browserReasoning.initialize('bb_live_Ik3SPoNO1HA3FVFkVipri0-FsZE');
  }
  
  async handleComplexRequest(message) {
    // Use BrowserBase for complex web automation
    const result = await this.browserReasoning.executeComplexTask(message, context);
    return result;
  }
}
```

## 🎯 Next Steps

1. **Run the simple test** to verify basic functionality
2. **Configure your project ID** if needed
3. **Test complex scenarios** with the full test suite
4. **Integrate with your AI agent** for advanced automation

## 📞 Support

If you encounter issues:
1. Check the browser console for error messages
2. Verify your API key and project ID
3. Test with the simple test first
4. Review the troubleshooting section above

Happy testing! 🚀
