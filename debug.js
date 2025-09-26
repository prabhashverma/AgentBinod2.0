// Debug script to identify Chrome extension issues
console.log('=== AI Agent Extension Debug ===');

// Check if we're in the right context
console.log('Context check:');
console.log('- window:', typeof window !== 'undefined');
console.log('- document:', typeof document !== 'undefined');
console.log('- chrome:', typeof chrome !== 'undefined');

if (typeof chrome !== 'undefined') {
  console.log('Chrome APIs available:');
  console.log('- chrome.runtime:', typeof chrome.runtime !== 'undefined');
  console.log('- chrome.tabs:', typeof chrome.tabs !== 'undefined');
  console.log('- chrome.storage:', typeof chrome.storage !== 'undefined');
  console.log('- chrome.sidePanel:', typeof chrome.sidePanel !== 'undefined');
  
  if (chrome.runtime) {
    console.log('- chrome.runtime.onMessage:', typeof chrome.runtime.onMessage !== 'undefined');
    console.log('- chrome.runtime.sendMessage:', typeof chrome.runtime.sendMessage !== 'undefined');
  }
}

// Check if we're in a content script context
if (typeof window !== 'undefined' && window.location) {
  console.log('Page URL:', window.location.href);
  console.log('Page title:', document.title);
}

// Check for common errors
try {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    console.log('✓ chrome.runtime.onMessage is available');
  } else {
    console.log('✗ chrome.runtime.onMessage is NOT available');
  }
} catch (error) {
  console.log('✗ Error checking chrome.runtime.onMessage:', error);
}

// Test basic functionality
try {
  if (typeof AIReasoningEngine !== 'undefined') {
    console.log('✓ AIReasoningEngine is available');
  } else {
    console.log('✗ AIReasoningEngine is NOT available');
  }
} catch (error) {
  console.log('✗ Error checking AIReasoningEngine:', error);
}

console.log('=== Debug Complete ===');
