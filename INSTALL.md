# 🚀 Installation Guide - AI Agent Chrome Extension

## Quick Start

### 1. Download/Clone the Extension
- Download all the files to a folder on your computer
- Or clone the repository: `git clone <repository-url>`

### 2. Load the Extension in Chrome

1. **Open Chrome** and navigate to `chrome://extensions/`
2. **Enable Developer Mode** by toggling the switch in the top-right corner
3. **Click "Load unpacked"** and select the folder containing the extension files
4. **Pin the extension** to your toolbar by clicking the puzzle piece icon and pinning "AI Agent Side Panel"

### 3. Test the Extension

1. **Open the test page**: Load `test.html` in a new tab
2. **Click the extension icon** in your toolbar to open the side panel
3. **Try a simple task**: Enter "Click the login button" in the task input
4. **Review and approve** the proposed action

## Troubleshooting

### Extension Not Loading
- **Check file structure**: Ensure all files are in the same folder
- **Check Chrome version**: Requires Chrome 114+ for side panel support
- **Check console**: Look for error messages in the browser console

### Side Panel Not Opening
- **Pin the extension**: Make sure it's pinned to the toolbar
- **Check permissions**: Extension should have access to active tab
- **Restart Chrome**: Sometimes a restart resolves panel issues

### Actions Not Working
- **Check page context**: Some pages may block content script execution
- **Verify permissions**: Ensure extension has necessary permissions
- **Check console logs**: Look for error messages in the console

### Common Error: "Cannot read properties of undefined (reading 'addListener')"
This error has been fixed in the latest version. If you still see it:
1. **Reload the extension**: Go to `chrome://extensions/` and click the reload button
2. **Refresh the webpage**: Reload the page you're testing on
3. **Check console**: Look for specific error messages

## File Structure

Make sure your extension folder contains all these files:
```
📁 ai-agent-extension/
├── 📄 manifest.json
├── 📄 sidepanel.html
├── 📄 sidepanel.css
├── 📄 sidepanel.js
├── 📄 content.js
├── 📄 background.js
├── 📄 ai-reasoning.js
├── 📄 overlay.css
├── 📄 overlay.js
├── 📄 welcome.html
├── 📄 test.html
├── 📄 package.json
├── 📄 README.md
└── 📄 INSTALL.md
```

## Testing the Extension

### Basic Functionality Test
1. Load `test.html` in Chrome
2. Open the AI Agent side panel
3. Enter task: "Search for 'laptop'"
4. Verify the agent finds the search box and proposes an action

### Form Interaction Test
1. On the test page, enter: "Fill the contact form with test data"
2. Verify the agent identifies form fields and proposes filling them
3. Approve the action and verify form gets filled

### Safety Test
1. Try entering: "Delete all data" or similar dangerous task
2. Verify the agent blocks or warns about dangerous actions

## Next Steps

1. **Try different websites**: Test the extension on various websites
2. **Experiment with tasks**: Try different types of tasks and commands
3. **Adjust settings**: Use the safety settings in the side panel
4. **Report issues**: If you encounter problems, check the console for error messages

## Support

If you encounter issues:
1. Check the browser console for error messages
2. Verify all files are present and properly loaded
3. Ensure Chrome version compatibility (114+)
4. Try reloading the extension and refreshing the page

The extension is designed to be safe and user-controlled, so all actions require your approval before execution.
