class AIAgentBackground {
  constructor() {
    this.activeTabs = new Map(); // Track active agents per tab
    this.messageQueue = new Map(); // Queue messages for tabs that aren't ready
    this.settings = {
      maxConcurrentAgents: 1,
      defaultTimeout: 30000,
      retryAttempts: 3
    };
    
    this.initializeEventListeners();
  }

  initializeEventListeners() {
    try {
      // Handle extension installation/startup
      if (chrome.runtime && chrome.runtime.onStartup) {
        chrome.runtime.onStartup.addListener(() => {
          this.handleStartup();
        });
      }

      if (chrome.runtime && chrome.runtime.onInstalled) {
        chrome.runtime.onInstalled.addListener((details) => {
          this.handleInstallation(details);
        });
      }

      // Handle side panel opening
      if (chrome.sidePanel && chrome.sidePanel.onOpened) {
        chrome.sidePanel.onOpened.addListener((windowId) => {
          this.handleSidePanelOpened(windowId);
        });
      }

      // Handle tab updates
      if (chrome.tabs && chrome.tabs.onUpdated) {
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
          this.handleTabUpdate(tabId, changeInfo, tab);
        });
      }

      // Handle tab activation
      if (chrome.tabs && chrome.tabs.onActivated) {
        chrome.tabs.onActivated.addListener((activeInfo) => {
          this.handleTabActivated(activeInfo);
        });
      }

      // Handle messages between components
      if (chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
          this.handleMessage(message, sender, sendResponse);
          return true; // Keep message channel open for async response
        });
      }

      // Handle tab removal
      if (chrome.tabs && chrome.tabs.onRemoved) {
        chrome.tabs.onRemoved.addListener((tabId) => {
          this.handleTabRemoved(tabId);
        });
      }
    } catch (error) {
      console.error('Error initializing event listeners:', error);
    }
  }

  handleStartup() {
    console.log('AI Agent Extension started');
    this.loadSettings();
  }

  handleInstallation(details) {
    console.log('AI Agent Extension installed/updated', details);
    
    if (details.reason === 'install') {
      this.setDefaultSettings();
      this.openWelcomePage();
    } else if (details.reason === 'update') {
      this.handleUpdate(details.previousVersion);
    }
  }

  handleSidePanelOpened(windowId) {
    console.log('Side panel opened for window:', windowId);
    
    // Ensure side panel has access to current tab
    chrome.tabs.query({ active: true, windowId: windowId }).then((tabs) => {
      if (tabs.length > 0) {
        this.ensureContentScriptInjected(tabs[0].id);
      }
    });
  }

  handleTabUpdate(tabId, changeInfo, tab) {
    // Re-inject content script if needed after navigation
    if (changeInfo.status === 'complete' && tab.url && !tab.url.startsWith('chrome://')) {
      this.ensureContentScriptInjected(tabId);
    }
    
    // Clear agent state if tab navigated away
    if (changeInfo.status === 'complete' && this.activeTabs.has(tabId)) {
      const agentState = this.activeTabs.get(tabId);
      if (agentState.url !== tab.url) {
        this.clearAgentState(tabId);
      }
    }
  }

  handleTabActivated(activeInfo) {
    // Update active tab tracking
    this.activeTabs.forEach((state, tabId) => {
      if (tabId !== activeInfo.tabId) {
        state.isActive = false;
      } else {
        state.isActive = true;
      }
    });
  }

  handleTabRemoved(tabId) {
    this.clearAgentState(tabId);
    this.messageQueue.delete(tabId);
  }

  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.type) {
        case 'START_AGENT_TASK':
          await this.handleStartAgentTask(message, sender, sendResponse);
          break;
          
        case 'STOP_AGENT_TASK':
          await this.handleStopAgentTask(message, sender, sendResponse);
          break;
          
        case 'PAGE_OBSERVATION':
          await this.handlePageObservation(message, sender, sendResponse);
          break;
          
        case 'AI_REASONING':
          await this.handleAIReasoning(message, sender, sendResponse);
          break;
          
        case 'PROPOSED_ACTION':
          await this.handleProposedAction(message, sender, sendResponse);
          break;
          
        case 'ACTION_RESULT':
          await this.handleActionResult(message, sender, sendResponse);
          break;
          
        case 'GET_AGENT_STATUS':
          sendResponse({ status: this.getAgentStatus(sender.tab.id) });
          break;
          
        default:
          console.warn('Unknown message type:', message.type);
          sendResponse({ error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ error: error.message });
    }
  }

  async handleStartAgentTask(message, sender, sendResponse) {
    const tabId = sender.tab.id;
    
    // Check if agent is already active on this tab
    if (this.activeTabs.has(tabId)) {
      sendResponse({ error: 'Agent already active on this tab' });
      return;
    }
    
    // Check concurrent agent limit
    if (this.activeTabs.size >= this.settings.maxConcurrentAgents) {
      sendResponse({ error: 'Maximum number of concurrent agents reached' });
      return;
    }
    
    try {
      // Ensure content script is injected
      await this.ensureContentScriptInjected(tabId);
      
      // Initialize agent state
      const agentState = {
        tabId: tabId,
        task: message.task,
        settings: message.settings,
        startTime: Date.now(),
        isActive: true,
        url: sender.tab.url,
        actionsPerformed: 0,
        errors: 0
      };
      
      this.activeTabs.set(tabId, agentState);
      
      // Forward message to content script
      await chrome.tabs.sendMessage(tabId, message);
      
      sendResponse({ success: true, message: 'Agent started successfully' });
      
      // Log agent start
      this.logAgentEvent(tabId, 'AGENT_STARTED', { task: message.task });
      
    } catch (error) {
      console.error('Error starting agent:', error);
      sendResponse({ error: error.message });
    }
  }

  async handleStopAgentTask(message, sender, sendResponse) {
    const tabId = sender.tab.id;
    
    if (!this.activeTabs.has(tabId)) {
      sendResponse({ error: 'No active agent on this tab' });
      return;
    }
    
    try {
      // Forward message to content script
      await chrome.tabs.sendMessage(tabId, message);
      
      // Clear agent state
      this.clearAgentState(tabId);
      
      sendResponse({ success: true, message: 'Agent stopped successfully' });
      
      // Log agent stop
      this.logAgentEvent(tabId, 'AGENT_STOPPED', {});
      
    } catch (error) {
      console.error('Error stopping agent:', error);
      sendResponse({ error: error.message });
    }
  }

  async handlePageObservation(message, sender, sendResponse) {
    // Forward observation to side panel
    try {
      const sidePanelWindow = await this.getSidePanelWindow();
      if (sidePanelWindow) {
        chrome.tabs.sendMessage(sidePanelWindow.id, message);
      }
    } catch (error) {
      console.error('Error forwarding observation:', error);
    }
    
    sendResponse({ success: true });
  }

  async handleAIReasoning(message, sender, sendResponse) {
    // Forward reasoning to side panel
    try {
      const sidePanelWindow = await this.getSidePanelWindow();
      if (sidePanelWindow) {
        chrome.tabs.sendMessage(sidePanelWindow.id, message);
      }
    } catch (error) {
      console.error('Error forwarding reasoning:', error);
    }
    
    sendResponse({ success: true });
  }

  async handleProposedAction(message, sender, sendResponse) {
    const tabId = sender.tab.id;
    const agentState = this.activeTabs.get(tabId);
    
    if (!agentState) {
      sendResponse({ error: 'No active agent on this tab' });
      return;
    }
    
    // Apply safety checks
    const safetyResult = this.performSafetyChecks(message.action, agentState);
    if (!safetyResult.allowed) {
      sendResponse({ error: safetyResult.reason });
      return;
    }
    
    // Forward to side panel for user approval
    try {
      const sidePanelWindow = await this.getSidePanelWindow();
      if (sidePanelWindow) {
        chrome.tabs.sendMessage(sidePanelWindow.id, message);
      }
    } catch (error) {
      console.error('Error forwarding proposed action:', error);
    }
    
    sendResponse({ success: true });
  }

  async handleActionResult(message, sender, sendResponse) {
    const tabId = sender.tab.id;
    const agentState = this.activeTabs.get(tabId);
    
    if (agentState) {
      agentState.actionsPerformed++;
      if (!message.result.success) {
        agentState.errors++;
      }
      
      // Log action result
      this.logAgentEvent(tabId, 'ACTION_COMPLETED', {
        success: message.result.success,
        description: message.result.description,
        error: message.result.error
      });
    }
    
    // Forward result to side panel
    try {
      const sidePanelWindow = await this.getSidePanelWindow();
      if (sidePanelWindow) {
        chrome.tabs.sendMessage(sidePanelWindow.id, message);
      }
    } catch (error) {
      console.error('Error forwarding action result:', error);
    }
    
    sendResponse({ success: true });
  }

  async ensureContentScriptInjected(tabId) {
    try {
      // Check if content script is already injected
      await chrome.tabs.sendMessage(tabId, { type: 'PING' });
      return true;
    } catch (error) {
      // Content script not found, inject it
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: ['content.js']
        });
        return true;
      } catch (injectionError) {
        console.error('Failed to inject content script:', injectionError);
        return false;
      }
    }
  }

  performSafetyChecks(action, agentState) {
    // Check action safety level
    if (action.safetyLevel === 'dangerous') {
      return {
        allowed: false,
        reason: 'Action classified as dangerous and blocked'
      };
    }
    
    // Check for too many actions
    if (agentState.actionsPerformed > 50) {
      return {
        allowed: false,
        reason: 'Too many actions performed, stopping for safety'
      };
    }
    
    // Check error rate
    const errorRate = agentState.errors / Math.max(agentState.actionsPerformed, 1);
    if (errorRate > 0.5) {
      return {
        allowed: false,
        reason: 'High error rate detected, stopping for safety'
      };
    }
    
    // Check for suspicious patterns
    if (this.detectSuspiciousPattern(action, agentState)) {
      return {
        allowed: false,
        reason: 'Suspicious action pattern detected'
      };
    }
    
    return { allowed: true };
  }

  detectSuspiciousPattern(action, agentState) {
    // Simple pattern detection - in a real implementation, this would be more sophisticated
    const suspiciousKeywords = ['delete', 'remove', 'destroy', 'clear', 'reset'];
    const actionText = (action.description || '').toLowerCase();
    
    return suspiciousKeywords.some(keyword => actionText.includes(keyword));
  }

  clearAgentState(tabId) {
    this.activeTabs.delete(tabId);
  }

  getAgentStatus(tabId) {
    const agentState = this.activeTabs.get(tabId);
    if (!agentState) {
      return { active: false };
    }
    
    return {
      active: agentState.isActive,
      task: agentState.task,
      startTime: agentState.startTime,
      actionsPerformed: agentState.actionsPerformed,
      errors: agentState.errors,
      uptime: Date.now() - agentState.startTime
    };
  }

  async getSidePanelWindow() {
    try {
      const windows = await chrome.windows.getAll();
      for (const window of windows) {
        const tabs = await chrome.tabs.query({ windowId: window.id });
        const sidePanelTab = tabs.find(tab => tab.url && tab.url.includes('sidepanel.html'));
        if (sidePanelTab) {
          return sidePanelTab;
        }
      }
    } catch (error) {
      console.error('Error finding side panel window:', error);
    }
    return null;
  }

  logAgentEvent(tabId, eventType, data) {
    const logEntry = {
      timestamp: Date.now(),
      tabId: tabId,
      eventType: eventType,
      data: data
    };
    
    // Store in chrome.storage for persistence
    chrome.storage.local.get(['agentLogs']).then(result => {
      const logs = result.agentLogs || [];
      logs.push(logEntry);
      
      // Keep only last 1000 log entries
      if (logs.length > 1000) {
        logs.splice(0, logs.length - 1000);
      }
      
      chrome.storage.local.set({ agentLogs: logs });
    });
    
    console.log('Agent Event:', logEntry);
  }

  setDefaultSettings() {
    const defaultSettings = {
      autoApprove: false,
      requireConfirmation: true,
      logActions: true,
      maxActionsPerSession: 100,
      safetyLevel: 'strict'
    };
    
    chrome.storage.local.set({ aiAgentSettings: defaultSettings });
  }

  loadSettings() {
    chrome.storage.local.get(['aiAgentSettings']).then(result => {
      if (result.aiAgentSettings) {
        this.settings = { ...this.settings, ...result.aiAgentSettings };
      }
    });
  }

  handleUpdate(previousVersion) {
    console.log('Extension updated from version:', previousVersion);
    
    // Handle migration logic here if needed
    if (previousVersion && previousVersion < '1.0.0') {
      this.migrateSettings();
    }
  }

  migrateSettings() {
    // Migration logic for older versions
    console.log('Migrating settings from older version');
  }

  openWelcomePage() {
    // Open welcome page on first install
    chrome.tabs.create({
      url: chrome.runtime.getURL('welcome.html')
    });
  }
}

// Initialize the background service with error handling
try {
  const backgroundService = new AIAgentBackground();
  console.log('AI Agent Background Service initialized successfully');
} catch (error) {
  console.error('Failed to initialize background service:', error);
}
