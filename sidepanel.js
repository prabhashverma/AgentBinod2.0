class AIAgentPanel {
  constructor() {
    this.isActive = false;
    this.currentTask = '';
    this.observationInterval = null;
    this.actionCount = 0;
    this.successCount = 0;
    
    this.initializeElements();
    this.bindEvents();
    this.loadSettings();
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
    
    this.refreshObservation.addEventListener('click', () => this.refreshObservation());
    this.highlightElements.addEventListener('click', () => this.toggleElementHighlighting());
    this.clearLog.addEventListener('click', () => this.clearLog());
    
    // Listen for messages from content script
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      try {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
          this.handleMessage(message, sender, sendResponse);
          return true; // Keep message channel open for async response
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
    
    // Send task to content script
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && chrome.tabs.sendMessage) {
          await chrome.tabs.sendMessage(tab.id, {
            type: 'START_AGENT_TASK',
            task: this.currentTask,
            settings: this.getSettings()
          });
        }
      }
    } catch (error) {
      this.log(`Error starting agent: ${error.message}`, 'error');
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
    this.refreshObservation();
    
    // Refresh observation every 2 seconds
    this.observationInterval = setInterval(() => {
      if (this.isActive) {
        this.refreshObservation();
      }
    }, 2000);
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

  clearLog() {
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
