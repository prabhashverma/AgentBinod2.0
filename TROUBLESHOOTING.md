# Troubleshooting Guide

## 🔧 **Common Issues & Solutions**

### **1. "Could not establish connection" Error**

**Problem:** The content script isn't communicating with the side panel.

**Solutions:**
1. **Refresh the page** - This reloads the content script
2. **Reload the extension** - Go to `chrome://extensions/` and click the reload button
3. **Check the page type** - Some pages (chrome://, chrome-extension://) can't be accessed

**What the AI will say:**
```
I'm having trouble reading this page. The page might not be fully loaded or the content script might not be injected.

Please try refreshing the page and asking again.
```

### **2. "Page content not accessible" Error**

**Problem:** The content script can't read the page content.

**Solutions:**
1. **Wait for page to load** - Some pages take time to load
2. **Check if page is interactive** - Some pages need user interaction first
3. **Try a different page** - Some pages have restrictions

### **3. "No content found" Error**

**Problem:** The AI can't find the requested content on the page.

**Solutions:**
1. **Be more specific** - "Find reviews" instead of "Find content"
2. **Check if content exists** - The page might not have that type of content
3. **Try different keywords** - "Find products" instead of "Find items"

### **4. Ollama Connection Issues**

**Problem:** The AI model isn't responding.

**Solutions:**
1. **Check if Ollama is running:**
   ```bash
   ollama list
   ```

2. **Start Ollama:**
   ```bash
   ollama serve
   ```

3. **Check the model:**
   ```bash
   ollama run llama3.1:8b "Hello"
   ```

### **5. Extension Not Working**

**Problem:** The extension isn't loading or working.

**Solutions:**
1. **Check manifest.json** - Make sure all files are included
2. **Reload the extension** - Go to `chrome://extensions/` and reload
3. **Check console errors** - Open Developer Tools and check for errors
4. **Restart Chrome** - Sometimes a restart helps

## 🚀 **Quick Fixes**

### **For Connection Errors:**
1. Refresh the page
2. Reload the extension
3. Try a different page

### **For Content Issues:**
1. Wait for page to load completely
2. Try scrolling the page
3. Be more specific in your requests

### **For AI Issues:**
1. Check if Ollama is running
2. Try a simple test: "Hello"
3. Check the browser console for errors

## 📋 **Debug Steps**

1. **Open Developer Tools** (F12)
2. **Check Console** for error messages
3. **Check Network** tab for failed requests
4. **Check Extensions** tab for extension errors

## 💡 **Best Practices**

1. **Always refresh the page** after installing the extension
2. **Wait for pages to load** before asking questions
3. **Be specific** in your requests
4. **Check Ollama** is running before using the AI
5. **Use simple requests** first to test functionality

## 🆘 **Still Having Issues?**

If you're still having problems:

1. **Check the console** for specific error messages
2. **Try a different page** to see if it's page-specific
3. **Restart Chrome** completely
4. **Reinstall the extension** if needed

The extension should work on most websites, but some pages (like chrome:// pages) can't be accessed for security reasons.