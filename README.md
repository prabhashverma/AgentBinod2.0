# AgentBinod 2.0

An intelligent AI-powered Chrome extension that acts as your personal web assistant. AgentBinod uses Ollama local LLM to observe web pages, understand your tasks, and perform automated actions with full user consent and safety guardrails.

## 🎯 Features

### Core Capabilities
- **Local LLM Integration**: Powered by Ollama for privacy-focused AI assistance
- **Visual Understanding**: Observes DOM structure and identifies interactive elements
- **Smart Reasoning**: AI-powered task analysis and action proposal
- **Automated Actions**: Click, type, scroll, navigate, and extract information
- **Safety First**: Built-in guardrails and user confirmation for all actions
- **Real-time Feedback**: Visual overlays and comprehensive logging
- **CORS Proxy**: Built-in proxy server for seamless Ollama communication

### User Interface
- **Side Panel**: Clean, modern interface accessible from browser toolbar
- **Task Input**: Natural language task descriptions
- **Live Observation**: Real-time page analysis and element highlighting
- **Action Approval**: Review and approve proposed actions before execution
- **Activity Logging**: Complete history of all agent activities

## 🚀 Installation

### Method 1: Load as Unpacked Extension (Development)

1. **Download/Clone** this repository to your local machine
2. **Open Chrome** and navigate to `chrome://extensions/`
3. **Enable Developer Mode** by toggling the switch in the top-right corner
4. **Click "Load unpacked"** and select the extension folder
5. **Pin the extension** to your toolbar for easy access

### Method 2: Install from Chrome Web Store (Coming Soon)

The extension will be available on the Chrome Web Store once it passes review.

## 📖 Usage Guide

### Getting Started

1. **Open the Side Panel**
   - Click the extension icon in your browser toolbar
   - The AI Agent side panel will open

2. **Navigate to a Web Page**
   - Go to any website where you want assistance
   - The agent will automatically start observing the page

3. **Describe Your Task**
   - Enter a clear, natural language description of what you want to do
   - Examples:
     - "Search for 'machine learning tutorials'"
     - "Fill out the contact form with test data"
     - "Click on the login button"
     - "Extract all product names from this page"

4. **Review and Approve**
   - The agent will analyze the page and propose actions
   - Review the proposed action and reasoning
   - Click "Approve" to execute or "Reject" to cancel

### Task Types Supported

#### 🔍 Search Tasks
```
"Search for 'Python tutorials'"
"Find articles about AI"
"Look up 'React components'"
```

#### 📝 Form Tasks
```
"Fill the contact form with test data"
"Enter my email in the newsletter signup"
"Complete the registration form"
```

#### 🖱️ Click Tasks
```
"Click the login button"
"Press the 'Add to Cart' button"
"Select the first product"
```

#### 🧭 Navigation Tasks
```
"Go to the about page"
"Navigate to the contact section"
"Open the FAQ page"
```

#### 📊 Extraction Tasks
```
"Extract all product names"
"Get the prices of all items"
"Copy all email addresses from this page"
```

### Safety Features

#### 🛡️ Built-in Safety Mechanisms
- **User Confirmation**: All actions require explicit approval
- **Safety Classification**: Actions are classified as safe, moderate, or dangerous
- **Auto-blocking**: Dangerous actions are automatically blocked
- **Error Rate Monitoring**: High error rates trigger safety stops
- **Action Limits**: Maximum actions per session to prevent runaway behavior

#### ⚙️ Safety Settings
- **Auto-approve safe actions**: Automatically approve low-risk actions
- **Require confirmation**: Force confirmation for all actions
- **Log all actions**: Keep detailed logs of all agent activities

## 🔧 Configuration

### Settings Panel
Access settings through the side panel interface:

- **Auto-approve safe actions**: Automatically approve actions classified as safe
- **Require confirmation**: Force user confirmation for all actions
- **Log all actions**: Enable comprehensive activity logging

### Advanced Configuration
For developers, additional configuration options are available in the background script:

```javascript
const settings = {
  maxConcurrentAgents: 1,
  defaultTimeout: 30000,
  retryAttempts: 3,
  confidenceThreshold: 0.7
};
```

## 🏗️ Architecture

### Extension Components

#### 1. Manifest (manifest.json)
- Defines extension permissions and structure
- Enables side panel, content scripts, and background service worker
- Grants access to active tab and scripting APIs

#### 2. Side Panel (sidepanel.html/css/js)
- Main user interface
- Task input and status display
- Action approval and control interface
- Real-time feedback and logging

#### 3. Content Script (content.js)
- DOM observation and interaction
- Element analysis and highlighting
- Action execution and result reporting
- Visual feedback overlays

#### 4. Background Service Worker (background.js)
- Extension lifecycle management
- Message routing between components
- Safety checks and action validation
- State management and persistence

#### 5. AI Reasoning Engine (ai-reasoning.js)
- Task analysis and classification
- Element relevance scoring
- Action proposal generation
- Safety assessment and learning

### Message Flow

```
Side Panel ←→ Background Worker ←→ Content Script
     ↓              ↓                    ↓
User Interface  Safety Checks    DOM Interaction
     ↓              ↓                    ↓
Task Input      Action Routing    Visual Feedback
```

## 🔍 Technical Details

### DOM Observation
- **Real-time Monitoring**: MutationObserver tracks DOM changes
- **Element Classification**: Interactive elements are categorized and analyzed
- **Visibility Detection**: Only visible, accessible elements are considered
- **Relevance Scoring**: AI engine scores elements based on task context

### Action Execution
- **Simulated User Actions**: Actions mimic real user interactions
- **Event Dispatching**: Proper event sequences for form interactions
- **Error Handling**: Comprehensive error catching and reporting
- **Result Validation**: Verification of action success

### Safety Implementation
- **Multi-layer Protection**: Extension, background, and content script safety checks
- **Pattern Recognition**: Detection of potentially dangerous actions
- **User Consent**: Explicit approval required for all actions
- **Audit Trail**: Complete logging of all activities

## 🧪 Testing

### Manual Testing Scenarios

#### Basic Functionality
1. **Page Observation**
   - Navigate to a complex webpage
   - Verify element detection and highlighting
   - Check observation data accuracy

2. **Task Processing**
   - Enter various task descriptions
   - Verify task type detection
   - Check reasoning quality

3. **Action Execution**
   - Test click actions on buttons and links
   - Test form filling with various input types
   - Test search functionality

#### Safety Testing
1. **Dangerous Action Blocking**
   - Try actions that might delete data
   - Verify blocking mechanisms work
   - Check user notifications

2. **Error Handling**
   - Test with broken or inaccessible elements
   - Verify graceful error handling
   - Check recovery mechanisms

### Automated Testing
```bash
# Run extension tests (when test suite is implemented)
npm test

# Lint code
npm run lint

# Build for production
npm run build
```

## 🐛 Troubleshooting

### Common Issues

#### Extension Not Loading
- **Check permissions**: Ensure all required permissions are granted
- **Reload extension**: Go to `chrome://extensions/` and reload the extension
- **Check console**: Look for error messages in the browser console

#### Side Panel Not Opening
- **Pin extension**: Make sure the extension is pinned to the toolbar
- **Check Chrome version**: Ensure you're using Chrome 114+ (side panel support)
- **Restart browser**: Sometimes a browser restart resolves panel issues

#### Actions Not Working
- **Check page permissions**: Some pages may block content script execution
- **Verify element visibility**: Ensure target elements are visible and accessible
- **Review action logs**: Check the activity log for error messages

#### Performance Issues
- **Limit concurrent agents**: Only run one agent at a time
- **Clear old logs**: Remove old activity logs to improve performance
- **Check memory usage**: Monitor extension memory usage in task manager

### Debug Mode
Enable debug mode by opening the browser console and running:
```javascript
// Enable verbose logging
localStorage.setItem('aiAgentDebug', 'true');

// View agent state
chrome.runtime.sendMessage({type: 'GET_AGENT_STATUS'});
```

## 🤝 Contributing

### Development Setup
1. **Clone the repository**
2. **Install dependencies** (if any)
3. **Load as unpacked extension** in Chrome
4. **Make changes** and test locally
5. **Submit pull request** with detailed description

### Code Style
- **ES6+ JavaScript** with modern syntax
- **Consistent indentation** (2 spaces)
- **Comprehensive comments** for complex logic
- **Error handling** for all async operations

### Pull Request Guidelines
- **Clear description** of changes made
- **Test coverage** for new features
- **Documentation updates** if needed
- **Screenshots** for UI changes

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Chrome Extensions API** for providing the foundation
- **Web Standards** for DOM and accessibility APIs
- **Open Source Community** for inspiration and feedback

## 📞 Support

### Getting Help
- **GitHub Issues**: Report bugs and request features
- **Documentation**: Check this README and inline code comments
- **Community**: Join discussions in GitHub Discussions

### Reporting Issues
When reporting issues, please include:
- **Chrome version** and operating system
- **Extension version** and installation method
- **Steps to reproduce** the issue
- **Expected vs actual behavior**
- **Console logs** if available

---

**⚠️ Disclaimer**: This extension is designed for legitimate automation tasks. Users are responsible for ensuring their use complies with website terms of service and applicable laws. The developers are not responsible for any misuse of this tool.
