class AIAgentPanel {
  constructor() {
    this.isActive = false;
    this.currentTask = '';
    this.observationInterval = null;
    this.actionCount = 0;
    this.successCount = 0;
    
    // Initialize Local LLM (Ollama with fallback to mock)
    this.llmManager = new OllamaLLMManager();
    
    this.initializeElements();
    this.bindEvents();
    this.loadSettings();
    this.initializeLLM();
  }

  initializeElements() {
    // Input elements
    this.taskInput = document.getElementById('taskInput');
    this.startAgent = document.getElementById('startAgent');
    this.stopAgent = document.getElementById('stopAgent');
    this.clearTask = document.getElementById('clearTask');
    
    // Display elements
    this.observationBox = document.getElementById('observationBox');
    this.reasoningBox = document.getElementById('reasoningBox');
    this.actionBox = document.getElementById('actionBox');
    this.logBox = document.getElementById('logBox');
    
    // Control elements
    this.statusIndicator = document.getElementById('statusIndicator');
    this.statusDot = this.statusIndicator.querySelector('.status-dot');
    this.statusText = this.statusIndicator.querySelector('.status-text');
    this.actionControls = document.getElementById('actionControls');
    
    // Action buttons
    this.approveAction = document.getElementById('approveAction');
    this.rejectAction = document.getElementById('rejectAction');
    this.modifyAction = document.getElementById('modifyAction');
    
    // Safety controls
    this.autoApprove = document.getElementById('autoApprove');
    this.requireConfirmation = document.getElementById('requireConfirmation');
    this.logActions = document.getElementById('logActions');
    
    // Stats
    this.actionCountEl = document.getElementById('actionCount');
    this.successRateEl = document.getElementById('successRate');
    
    // Other controls
    this.refreshObservation = document.getElementById('refreshObservation');
    this.highlightElements = document.getElementById('highlightElements');
    this.clearLog = document.getElementById('clearLog');
  }

  bindEvents() {
    this.startAgent.addEventListener('click', () => this.startAgentTask());
    this.stopAgent.addEventListener('click', () => this.stopAgentTask());
    this.clearTask.addEventListener('click', () => this.clearCurrentTask());
    
    this.approveAction.addEventListener('click', () => this.approveCurrentAction());
    this.rejectAction.addEventListener('click', () => this.rejectCurrentAction());
    this.modifyAction.addEventListener('click', () => this.modifyCurrentAction());
    
    this.refreshObservation.addEventListener('click', async () => {
      try {
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab && chrome.tabs.sendMessage) {
            const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_OBSERVATION' });
            
            if (response && response.observation) {
              this.displayObservation(response.observation);
            }
          }
        }
      } catch (error) {
        this.log(`Error refreshing observation: ${error.message}`, 'error');
      }
    });
    
    this.highlightElements.addEventListener('click', () => this.toggleElementHighlighting());
    this.clearLog.addEventListener('click', () => this.clearLogEntries());
    
    // Add model status check button
    this.checkModelStatus = document.getElementById('checkModelStatus');
    if (this.checkModelStatus) {
      this.checkModelStatus.addEventListener('click', () => this.checkModelStatus());
    }
    
    // Listen for messages from content script
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      try {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
          // Handle the message
          this.handleMessage(message, sender, sendResponse);
          
          // Only return true if we're going to send an async response
          if (sendResponse) {
            return true; // Keep message channel open for async response
          }
          return false; // No async response needed
        });
      } catch (error) {
        console.error('Error setting up message listener:', error);
      }
    } else {
      console.warn('Chrome runtime APIs not available in side panel context');
    }

    // Save settings when changed
    [this.autoApprove, this.requireConfirmation, this.logActions].forEach(el => {
      el.addEventListener('change', () => this.saveSettings());
    });
  }

  async startAgentTask() {
    this.currentTask = this.taskInput.value.trim();
    
    if (!this.currentTask) {
      this.log('Please enter a task description', 'warning');
      return;
    }

    this.isActive = true;
    this.updateStatus('observing', 'Observing');
    
    this.startAgent.disabled = true;
    this.stopAgent.disabled = false;
    
    this.log(`Starting task: "${this.currentTask}"`, 'info');
    
    // Start observing the page
    this.startObservation();
    
    // Use Local LLM for reasoning
    await this.processTaskWithLLM();
    
    // Send task to content script for execution
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && chrome.tabs.sendMessage) {
          // Add timeout to prevent hanging
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Message timeout')), 5000)
          );
          
          const messagePromise = chrome.tabs.sendMessage(tab.id, {
            type: 'START_AGENT_TASK',
            task: this.currentTask,
            settings: this.getSettings()
          });
          
          await Promise.race([messagePromise, timeoutPromise]);
          this.log('Task sent to content script successfully', 'success');
        } else {
          this.log('Chrome tabs API not available', 'warning');
        }
      } else {
        this.log('Chrome API not available', 'warning');
      }
    } catch (error) {
      this.log(`Error starting agent: ${error.message}`, 'error');
      // Continue anyway - the agent can still work locally
    }
  }

  stopAgentTask() {
    this.isActive = false;
    this.updateStatus('ready', 'Ready');
    
    this.startAgent.disabled = false;
    this.stopAgent.disabled = true;
    
    this.clearObservationInterval();
    this.hideActionControls();
    
    this.log('Agent stopped by user', 'info');
    
    // Notify content script
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        if (tab && chrome.tabs.sendMessage) {
          chrome.tabs.sendMessage(tab.id, { type: 'STOP_AGENT_TASK' });
        }
      });
    }
  }

  clearCurrentTask() {
    this.taskInput.value = '';
    this.currentTask = '';
    this.clearObservationBox();
    this.clearReasoningBox();
    this.clearActionBox();
    this.hideActionControls();
  }

  startObservation() {
    // Use arrow function to preserve 'this' context
    const refreshObservation = async () => {
      try {
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab && chrome.tabs.sendMessage) {
            const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_OBSERVATION' });
            
            if (response && response.observation) {
              this.displayObservation(response.observation);
            }
          }
        }
      } catch (error) {
        this.log(`Error refreshing observation: ${error.message}`, 'error');
        // Show fallback observation data
        this.displayFallbackObservation();
      }
    };
    
    // Initial observation
    refreshObservation();
    
    // Refresh observation every 2 seconds
    this.observationInterval = setInterval(() => {
      if (this.isActive) {
        refreshObservation();
      }
    }, 2000);
  }

  displayFallbackObservation() {
    const fallbackData = {
      title: document.title || 'Current Page',
      url: window.location.href || 'Unknown URL',
      visibleElements: 'Unable to analyze page elements',
      keyElements: []
    };
    this.displayObservation(fallbackData);
  }

  async refreshObservation() {
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && chrome.tabs.sendMessage) {
          const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_OBSERVATION' });
          
          if (response && response.observation) {
            this.displayObservation(response.observation);
          }
        }
      }
    } catch (error) {
      this.log(`Error refreshing observation: ${error.message}`, 'error');
    }
  }

  displayObservation(observation) {
    this.observationBox.innerHTML = `
      <div class="observation-content">
        <h4>Page Title:</h4>
        <p>${observation.title || 'Unknown'}</p>
        
        <h4>URL:</h4>
        <p>${observation.url || 'Unknown'}</p>
        
        <h4>Visible Elements:</h4>
        <p>${observation.visibleElements || 0} interactive elements found</p>
        
        <h4>Key Elements:</h4>
        <ul>
          ${observation.keyElements ? observation.keyElements.map(el => 
            `<li><strong>${el.type}:</strong> ${el.description}</li>`
          ).join('') : '<li>No key elements identified</li>'}
        </ul>
      </div>
    `;
  }

  clearObservationBox() {
    this.observationBox.innerHTML = `
      <div class="observation-placeholder">
        Click "Start Agent" to begin observing the page
      </div>
    `;
  }

  displayReasoning(reasoning) {
    this.reasoningBox.innerHTML = `
      <div class="reasoning-content">
        <h4>Analysis:</h4>
        <p>${reasoning.analysis || 'No analysis available'}</p>
        
        <h4>Next Steps:</h4>
        <p>${reasoning.nextSteps || 'No next steps identified'}</p>
        
        <h4>Confidence:</h4>
        <p>${reasoning.confidence || 0}%</p>
      </div>
    `;
  }

  clearReasoningBox() {
    this.reasoningBox.innerHTML = `
      <div class="reasoning-placeholder">
        AI reasoning will appear here...
      </div>
    `;
  }

  displayProposedAction(action) {
    this.actionBox.innerHTML = `
      <div class="action-content">
        <h4>Action Type:</h4>
        <p>${action.type || 'Unknown'}</p>
        
        <h4>Target Element:</h4>
        <p>${action.target || 'No target specified'}</p>
        
        <h4>Description:</h4>
        <p>${action.description || 'No description available'}</p>
        
        <h4>Safety Level:</h4>
        <p class="safety-${action.safetyLevel || 'unknown'}">${action.safetyLevel || 'Unknown'}</p>
      </div>
    `;
    
    this.showActionControls();
  }

  clearActionBox() {
    this.actionBox.innerHTML = `
      <div class="action-placeholder">
        No action proposed yet
      </div>
    `;
  }

  showActionControls() {
    this.actionControls.style.display = 'flex';
  }

  hideActionControls() {
    this.actionControls.style.display = 'none';
  }

  async approveCurrentAction() {
    this.updateStatus('acting', 'Acting');
    this.log('Action approved by user', 'info');
    
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && chrome.tabs.sendMessage) {
          await chrome.tabs.sendMessage(tab.id, { type: 'EXECUTE_APPROVED_ACTION' });
        }
      }
      
      this.actionCount++;
      this.actionCountEl.textContent = this.actionCount;
      
      this.hideActionControls();
      this.clearActionBox();
      
    } catch (error) {
      this.log(`Error executing action: ${error.message}`, 'error');
    }
  }

  rejectCurrentAction() {
    this.log('Action rejected by user', 'warning');
    this.hideActionControls();
    this.clearActionBox();
  }

  modifyCurrentAction() {
    // TODO: Implement action modification UI
    this.log('Action modification requested (not implemented yet)', 'warning');
  }

  toggleElementHighlighting() {
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        if (tab && chrome.tabs.sendMessage) {
          chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_ELEMENT_HIGHLIGHTING' });
        }
      });
    }
  }

  log(message, type = 'info') {
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${type}`;
    logEntry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    
    this.logBox.appendChild(logEntry);
    this.logBox.scrollTop = this.logBox.scrollHeight;
    
    // Keep only last 50 log entries
    while (this.logBox.children.length > 50) {
      this.logBox.removeChild(this.logBox.firstChild);
    }
  }

  clearLogEntries() {
    this.logBox.innerHTML = '';
    this.log('Log cleared', 'info');
  }

  clearObservationInterval() {
    if (this.observationInterval) {
      clearInterval(this.observationInterval);
      this.observationInterval = null;
    }
  }

  updateStatus(type, text) {
    this.statusDot.className = `status-dot ${type}`;
    this.statusText.textContent = text;
  }

  getSettings() {
    return {
      autoApprove: this.autoApprove.checked,
      requireConfirmation: this.requireConfirmation.checked,
      logActions: this.logActions.checked
    };
  }

  saveSettings() {
    const settings = this.getSettings();
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ aiAgentSettings: settings });
    }
  }

  loadSettings() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['aiAgentSettings']).then(result => {
        if (result.aiAgentSettings) {
          const settings = result.aiAgentSettings;
          this.autoApprove.checked = settings.autoApprove || false;
          this.requireConfirmation.checked = settings.requireConfirmation !== false;
          this.logActions.checked = settings.logActions !== false;
        }
      });
    }
  }

  handleMessage(message, sender, sendResponse) {
    switch (message.type) {
      case 'PAGE_OBSERVATION':
        this.displayObservation(message.observation);
        break;
        
      case 'AI_REASONING':
        this.displayReasoning(message.reasoning);
        break;
        
      case 'PROPOSED_ACTION':
        this.displayProposedAction(message.action);
        
        // Auto-approve if enabled and action is safe
        if (this.autoApprove.checked && message.action.safetyLevel === 'safe') {
          setTimeout(() => this.approveCurrentAction(), 1000);
        }
        break;
        
      case 'ACTION_RESULT':
        this.handleActionResult(message.result);
        break;
        
      case 'AGENT_ERROR':
        this.log(`Agent error: ${message.error}`, 'error');
        break;
    }
  }

  handleActionResult(result) {
    if (result.success) {
      this.successCount++;
      this.log(`Action completed successfully: ${result.description}`, 'success');
    } else {
      this.log(`Action failed: ${result.error}`, 'error');
    }
    
    // Update success rate
    const successRate = this.actionCount > 0 ? 
      Math.round((this.successCount / this.actionCount) * 100) : 100;
    this.successRateEl.textContent = `${successRate}%`;
    
    this.updateStatus('observing', 'Observing');
  }

  async initializeLLM() {
    this.log("Initializing local LLM...", "info");
    const success = await this.llmManager.initialize();
    if (success) {
      const status = this.llmManager.getStatus();
      if (status.isOllama && !status.fallbackMode) {
        this.log(`Ollama LLM ready! Model: ${status.modelName} - Advanced AI reasoning enabled`, "success");
        this.updateStatus('ready', 'Ready with Ollama AI');
      } else {
        this.log("Local LLM (Mock) ready! - Advanced reasoning enabled", "success");
        this.updateStatus('ready', 'Ready with AI');
      }
      
      // Log detailed status for debugging
      this.logModelStatus(status);
    } else {
      this.log("Failed to initialize LLM, using basic reasoning", "warning");
      this.updateStatus('ready', 'Ready (Basic)');
    }
  }

  logModelStatus(status) {
    this.log("=== LLM Status Details ===", "info");
    this.log(`Initialized: ${status.initialized}`, "info");
    this.log(`Model: ${status.modelName}`, "info");
    this.log(`Is Ollama: ${status.isOllama}`, "info");
    this.log(`Fallback Mode: ${status.fallbackMode}`, "info");
    if (status.availableModels) {
      this.log(`Available Models: ${status.availableModels}`, "info");
    }
    this.log("========================", "info");
  }

  async checkModelStatus() {
    this.log("Checking LLM model status...", "info");
    try {
      const status = this.llmManager.getStatus();
      this.logModelStatus(status);
      
      if (status.isOllama && !status.fallbackMode) {
        this.log("✅ Ollama is running with real AI model!", "success");
        
        // Test the model with a simple task
        this.log("Testing model with simple task...", "info");
        await this.testModelWithSimpleTask();
        return true;
      } else if (status.fallbackMode) {
        this.log("⚠️ Using fallback mode - Ollama not available", "warning");
        this.log("💡 To use real AI: Install Ollama and run 'ollama serve'", "info");
        return false;
      } else {
        this.log("ℹ️ Using Mock LLM - Ollama not installed/running", "info");
        this.log("💡 To use real AI: Install Ollama and run 'ollama serve'", "info");
        return false;
      }
    } catch (error) {
      this.log(`❌ Error checking model status: ${error.message}`, "error");
      return false;
    }
  }

  async testModelWithSimpleTask() {
    try {
      const testTask = "Click the search button";
      const testContext = {
        title: "Test Page",
        url: "https://example.com",
        keyElements: [
          { tagName: "button", text: "Search", clickable: true },
          { tagName: "input", type: "text", placeholder: "Search..." }
        ]
      };
      
      this.log(`Testing with task: "${testTask}"`, "info");
      this.log("Sending request to LLM...", "info");
      
      const response = await this.llmManager.generateResponse(testTask, testContext);
      
      if (!response) {
        this.log("❌ No response received from LLM", "error");
        return false;
      }
      
      this.log("✅ Model Response:", "success");
      this.log(`   Action: ${response.action}`, "info");
      this.log(`   Target: ${response.target}`, "info");
      this.log(`   Reasoning: ${response.reasoning}`, "info");
      this.log(`   Confidence: ${(response.confidence * 100).toFixed(1)}%`, "info");
      this.log(`   Safety: ${response.safety_level}`, "info");
      
      return true;
    } catch (error) {
      this.log(`❌ Model test failed: ${error.message}`, "error");
      this.log(`Error type: ${error.name}`, "error");
      this.log(`Full error: ${error.stack}`, "error");
      return false;
    }
  }

  async processTaskWithLLM() {
    try {
      // Get current page observation
      const observation = await this.getCurrentObservation();
      
      this.log("Processing task with AI reasoning...", "info");
      
      // Use LLM for reasoning
      const llmResponse = await this.llmManager.generateResponse(
        this.currentTask, 
        observation
      );
      
      this.displayLLMReasoning(llmResponse);
      
      // Propose action if confidence is high enough
      if (llmResponse.confidence > 0.6) {
        this.proposeLLMAction(llmResponse);
      } else {
        this.log(`Low confidence (${Math.round(llmResponse.confidence * 100)}%), manual review recommended`, "warning");
      }
      
    } catch (error) {
      this.log(`LLM error: ${error.message}`, "error");
      this.displayFallbackReasoning();
    }
  }

  async getCurrentObservation() {
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && chrome.tabs.sendMessage) {
          const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_OBSERVATION' });
          return response?.observation || this.getFallbackObservation();
        }
      }
    } catch (error) {
      this.log(`Error getting observation: ${error.message}`, "error");
    }
    return this.getFallbackObservation();
  }

  getFallbackObservation() {
    return {
      title: document.title || 'Current Page',
      url: window.location.href || 'Unknown URL',
      visibleElements: [],
      keyElements: []
    };
  }

  displayLLMReasoning(response) {
    this.reasoningBox.innerHTML = `
      <div class="reasoning-content">
        <h4>🧠 AI Analysis:</h4>
        <p><strong>Reasoning:</strong> ${response.reasoning}</p>
        
        <h4>🎯 Proposed Action:</h4>
        <p><strong>Type:</strong> ${response.action}</p>
        <p><strong>Target:</strong> ${response.target}</p>
        
        <h4>🛡️ Safety & Confidence:</h4>
        <p><strong>Safety Level:</strong> <span class="safety-${response.safety_level}">${response.safety_level}</span></p>
        <p><strong>Confidence:</strong> ${Math.round(response.confidence * 100)}%</p>
        
        <p><em>💡 Using intelligent rule-based reasoning</em></p>
      </div>
    `;
  }

  displayFallbackReasoning() {
    this.reasoningBox.innerHTML = `
      <div class="reasoning-content">
        <h4>⚠️ Fallback Mode:</h4>
        <p>LLM is not available. Using basic rule-based reasoning.</p>
        <p><strong>Task:</strong> ${this.currentTask}</p>
        <p><strong>Status:</strong> Manual review recommended</p>
      </div>
    `;
  }

  proposeLLMAction(response) {
    const action = {
      type: response.action,
      target: response.target,
      description: `${response.action}: ${response.target}`,
      safetyLevel: response.safety_level,
      confidence: response.confidence,
      reasoning: response.reasoning
    };
    
    this.displayProposedAction(action);
  }
}

// Initialize the panel when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  try {
    new AIAgentPanel();
    console.log('AI Agent Panel initialized successfully');
  } catch (error) {
    console.error('Failed to initialize AI Agent Panel:', error);
  }
});
