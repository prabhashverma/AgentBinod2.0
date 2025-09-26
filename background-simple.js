// Simplified background script for better compatibility
console.log('AI Agent Background Script Loading...');

// Handle extension icon click to open side panel
chrome.action.onClicked.addListener(async (tab) => {
  console.log('Extension icon clicked, opening side panel...');
  try {
    await chrome.sidePanel.open({ windowId: tab.windowId });
    console.log('Side panel opened successfully');
  } catch (error) {
    console.error('Error opening side panel:', error);
  }
});

// Basic message handling
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message);
  
  try {
    switch (message.type) {
      case 'PING':
        sendResponse({ status: 'pong' });
        break;
      case 'GET_STATUS':
        sendResponse({ status: 'active', timestamp: Date.now() });
        break;
      case 'OPEN_SIDE_PANEL':
        chrome.sidePanel.open({ windowId: sender.tab.windowId });
        sendResponse({ status: 'opened' });
        break;
      default:
        sendResponse({ error: 'Unknown message type' });
    }
  } catch (error) {
    console.error('Error handling message:', error);
    sendResponse({ error: error.message });
  }
  
  return true; // Keep message channel open
});

// Basic installation handler
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Extension installed/updated:', details.reason);
  
  // Enable side panel for all tabs
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

console.log('AI Agent Background Script Loaded Successfully');
