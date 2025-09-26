# 🔧 Troubleshooting Guide

## Current Issues and Solutions

### 1. Service Worker Registration Failed (Status Code: 15)
**Cause**: This usually indicates a syntax error or compatibility issue in the background script.

**Solution**:
1. **Reload the extension**: Go to `chrome://extensions/` and click the reload button
2. **Check the console**: Look for specific error messages
3. **Use the simplified background script**: I've created `background-simple.js` for better compatibility

### 2. "Cannot read properties of undefined (reading 'addListener')"
**Cause**: Chrome APIs not available in the current context.

**Solution**:
1. **Check Chrome version**: Requires Chrome 114+ for side panel support
2. **Verify extension permissions**: Ensure all required permissions are granted
3. **Check console logs**: Look for the debug output I added

## Step-by-Step Fix Process

### Step 1: Clear All Errors
1. Go to `chrome://extensions/`
2. Find "AI Agent Side Panel"
3. Click "Clear all" in the errors section
4. Click the reload button (circular arrow)

### Step 2: Test with Debug Script
1. Open any webpage
2. Open Developer Tools (F12)
3. Go to Console tab
4. Look for debug output starting with "=== AI Agent Extension Debug ==="
5. Check what APIs are available

### Step 3: Verify Extension Loading
1. Check that the extension shows as "Enabled" (blue toggle on)
2. Verify the service worker shows as "Active" (not "Inactive")
3. Look for any remaining error messages

### Step 4: Test Basic Functionality
1. Click the extension icon in the toolbar
2. The side panel should open
3. Try entering a simple task like "Click any button"

## Common Solutions

### If Service Worker Still Fails:
```javascript
// Use this minimal background script instead
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Message received:', message);
  sendResponse({ status: 'ok' });
  return true;
});
```

### If Side Panel Doesn't Open:
1. **Check Chrome version**: Must be Chrome 114+
2. **Try incognito mode**: Test if it's a profile issue
3. **Disable other extensions**: Check for conflicts

### If Content Script Fails:
1. **Check page permissions**: Some pages block content scripts
2. **Try different websites**: Test on various sites
3. **Check console errors**: Look for specific error messages

## Debug Information

The debug script will show:
- ✅ Available Chrome APIs
- ✅ Context information
- ✅ Error details
- ✅ Component availability

## Quick Fix Commands

### Reload Extension:
1. Go to `chrome://extensions/`
2. Click reload button on AI Agent Side Panel

### Clear Extension Data:
1. Go to `chrome://extensions/`
2. Click "Details" on AI Agent Side Panel
3. Click "Extension options" (if available)
4. Clear any stored data

### Reset Extension:
1. Remove the extension
2. Reload the page
3. Reinstall the extension

## Still Having Issues?

If problems persist:
1. **Check Chrome version**: Must be 114+ for side panel
2. **Try different browser**: Test in Edge or Firefox
3. **Check system requirements**: Ensure adequate permissions
4. **Report specific errors**: Include console output and Chrome version

## Expected Behavior After Fix

✅ Extension loads without errors  
✅ Service worker shows as "Active"  
✅ Side panel opens when clicking extension icon  
✅ No "addListener" errors in console  
✅ Debug script shows all APIs available  
