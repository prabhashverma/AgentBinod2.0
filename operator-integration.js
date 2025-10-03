/**
 * OpenAI Operator Integration Layer
 * Connects the operator with your existing chat panel and BrowserBase
 */

class OperatorIntegration {
  constructor() {
    this.operator = new OpenAIOperator();
    this.chatPanel = null;
    this.isInitialized = false;
  }

  /**
   * Initialize the operator integration
   */
  async initialize(chatPanel) {
    console.log('🔗 Initializing OpenAI Operator Integration...');
    
    this.chatPanel = chatPanel;
    
    // Wait for operator to be ready
    await this.operator.initialize();
    
    // Set up chat panel integration
    this.setupChatIntegration();
    
    // Set up keyboard shortcuts
    this.setupKeyboardShortcuts();
    
    this.isInitialized = true;
    console.log('✅ OpenAI Operator Integration ready!');
  }

  /**
   * Setup integration with chat panel
   */
  setupChatIntegration() {
    if (!this.chatPanel) return;

    // Add operator-specific UI elements
    this.addOperatorControls();
    
    // Override chat panel's complex request handler
    const originalHandleComplexRequest = this.chatPanel.handleComplexRequest;
    this.chatPanel.handleComplexRequest = async (message) => {
      // Check if this is an operator task
      if (this.isOperatorTask(message)) {
        return await this.handleOperatorTask(message);
      } else {
        return await originalHandleComplexRequest.call(this.chatPanel, message);
      }
    };
  }

  /**
   * Add operator-specific controls to chat panel
   */
  addOperatorControls() {
    const chatContainer = document.querySelector('.chat-container');
    if (!chatContainer) return;

    // Create operator control panel
    const operatorPanel = document.createElement('div');
    operatorPanel.className = 'operator-controls';
    operatorPanel.innerHTML = `
      <div class="operator-header">
        <h3>🤖 OpenAI Operator</h3>
        <div class="operator-status">
          <span class="status-indicator" id="operatorStatus">Ready</span>
        </div>
      </div>
      
      <div class="operator-actions">
        <button id="startOperator" class="btn btn-primary">
          🎯 Start Operator Mode
        </button>
        <button id="stopOperator" class="btn btn-secondary" disabled>
          ⏹️ Stop Operator
        </button>
        <button id="showOperatorHistory" class="btn btn-info">
          📋 Show History
        </button>
      </div>
      
      <div class="operator-settings">
        <h4>Settings</h4>
        <label>
          <input type="checkbox" id="showVisualFeedback" checked>
          Show visual feedback
        </label>
        <label>
          <input type="checkbox" id="autoRetry" checked>
          Auto-retry failed actions
        </label>
        <label>
          Action delay: <input type="number" id="actionDelay" value="1000" min="100" max="5000">
          ms
        </label>
      </div>
      
      <div class="operator-examples">
        <h4>Example Tasks</h4>
        <div class="example-tasks">
          <button class="example-task" data-task="Click the login button">
            🔐 Login to this site
          </button>
          <button class="example-task" data-task="Find and click the search box, then type 'AI automation'">
            🔍 Search for AI automation
          </button>
          <button class="example-task" data-task="Scroll down to find the footer">
            📜 Scroll to footer
          </button>
          <button class="example-task" data-task="Fill out the contact form with sample data">
            📝 Fill contact form
          </button>
        </div>
      </div>
    `;

    // Add styles
    const style = document.createElement('style');
    style.textContent = `
      .operator-controls {
        background: #f8f9fa;
        border: 1px solid #dee2e6;
        border-radius: 8px;
        padding: 16px;
        margin: 16px 0;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      
      .operator-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
      }
      
      .operator-header h3 {
        margin: 0;
        color: #2c3e50;
      }
      
      .status-indicator {
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: bold;
      }
      
      .status-indicator.ready {
        background: #d4edda;
        color: #155724;
      }
      
      .status-indicator.active {
        background: #fff3cd;
        color: #856404;
      }
      
      .status-indicator.error {
        background: #f8d7da;
        color: #721c24;
      }
      
      .operator-actions {
        display: flex;
        gap: 8px;
        margin-bottom: 16px;
        flex-wrap: wrap;
      }
      
      .btn {
        padding: 8px 16px;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        transition: all 0.2s;
      }
      
      .btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      
      .btn-primary {
        background: #007bff;
        color: white;
      }
      
      .btn-primary:hover:not(:disabled) {
        background: #0056b3;
      }
      
      .btn-secondary {
        background: #6c757d;
        color: white;
      }
      
      .btn-info {
        background: #17a2b8;
        color: white;
      }
      
      .operator-settings {
        margin-bottom: 16px;
      }
      
      .operator-settings label {
        display: block;
        margin: 8px 0;
        font-size: 14px;
      }
      
      .operator-settings input[type="number"] {
        width: 80px;
        margin: 0 4px;
      }
      
      .example-tasks {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      
      .example-task {
        padding: 8px 12px;
        background: white;
        border: 1px solid #dee2e6;
        border-radius: 4px;
        cursor: pointer;
        text-align: left;
        font-size: 14px;
        transition: all 0.2s;
      }
      
      .example-task:hover {
        background: #e9ecef;
        border-color: #adb5bd;
      }
    `;

    document.head.appendChild(style);
    chatContainer.insertBefore(operatorPanel, chatContainer.firstChild);

    // Set up event listeners
    this.setupOperatorEventListeners(operatorPanel);
  }

  /**
   * Setup event listeners for operator controls
   */
  setupOperatorEventListeners(panel) {
    // Start/Stop buttons
    document.getElementById('startOperator').addEventListener('click', () => {
      this.startOperatorMode();
    });

    document.getElementById('stopOperator').addEventListener('click', () => {
      this.stopOperatorMode();
    });

    // Show history button
    document.getElementById('showOperatorHistory').addEventListener('click', () => {
      this.showOperatorHistory();
    });

    // Example task buttons
    panel.querySelectorAll('.example-task').forEach(button => {
      button.addEventListener('click', () => {
        const task = button.dataset.task;
        this.executeOperatorTask(task);
      });
    });

    // Settings
    document.getElementById('showVisualFeedback').addEventListener('change', (e) => {
      this.operator.showVisualFeedback = e.target.checked;
    });

    document.getElementById('actionDelay').addEventListener('change', (e) => {
      this.operator.actionDelay = parseInt(e.target.value);
    });
  }

  /**
   * Check if a message is an operator task
   */
  isOperatorTask(message) {
    const operatorKeywords = [
      'click', 'scroll', 'type', 'fill', 'navigate',
      'find and click', 'go to', 'select', 'choose',
      'press', 'tap', 'swipe', 'drag', 'drop'
    ];

    const lowerMessage = message.toLowerCase();
    return operatorKeywords.some(keyword => lowerMessage.includes(keyword));
  }

  /**
   * Handle operator task
   */
  async handleOperatorTask(message) {
    console.log('🎯 Handling operator task:', message);
    
    this.updateOperatorStatus('active', 'Working...');
    
    try {
      // Add operator message to chat
      this.chatPanel.addMessage('assistant', `🤖 **OpenAI Operator Mode**\n\nExecuting: "${message}"\n\n⏳ Planning and executing...`);
      
      // Execute the task
      const result = await this.operator.executeTask(message);
      
      if (result.success) {
        this.chatPanel.addMessage('assistant', `✅ **Task Completed Successfully!**\n\n**Task:** ${result.task}\n\n**Actions Performed:** ${result.actionHistory.length}\n\n**Summary:** ${JSON.stringify(result.results, null, 2)}`);
      } else {
        this.chatPanel.addMessage('assistant', `❌ **Task Failed**\n\n**Error:** ${result.error}\n\n**Actions Attempted:** ${result.actionHistory.length}`);
      }
      
      this.updateOperatorStatus('ready', 'Ready');
      
      return result;
      
    } catch (error) {
      console.error('Operator task error:', error);
      this.chatPanel.addMessage('assistant', `❌ **Operator Error:** ${error.message}`);
      this.updateOperatorStatus('error', 'Error');
      
      throw error;
    }
  }

  /**
   * Start operator mode
   */
  startOperatorMode() {
    this.operator.isActive = true;
    this.updateOperatorStatus('active', 'Active');
    
    // Update button states
    document.getElementById('startOperator').disabled = true;
    document.getElementById('stopOperator').disabled = false;
    
    this.chatPanel.addMessage('assistant', '🤖 **Operator Mode Started**\n\nI can now take control of the browser. Try asking me to:\n- Click buttons or links\n- Fill out forms\n- Scroll through pages\n- Navigate to specific sections\n\nJust describe what you want me to do!');
  }

  /**
   * Stop operator mode
   */
  stopOperatorMode() {
    this.operator.isActive = false;
    this.operator.cleanup();
    this.updateOperatorStatus('ready', 'Ready');
    
    // Update button states
    document.getElementById('startOperator').disabled = false;
    document.getElementById('stopOperator').disabled = true;
    
    this.chatPanel.addMessage('assistant', '⏹️ **Operator Mode Stopped**\n\nI\'m no longer taking control of the browser.');
  }

  /**
   * Execute operator task directly
   */
  async executeOperatorTask(task) {
    if (!this.isInitialized) {
      await this.initialize(this.chatPanel);
    }
    
    // Add task to chat input
    const chatInput = document.querySelector('.chat-input input');
    if (chatInput) {
      chatInput.value = task;
      chatInput.dispatchEvent(new Event('input'));
    }
    
    // Trigger the task
    await this.handleOperatorTask(task);
  }

  /**
   * Update operator status
   */
  updateOperatorStatus(status, text) {
    const statusElement = document.getElementById('operatorStatus');
    if (statusElement) {
      statusElement.className = `status-indicator ${status}`;
      statusElement.textContent = text;
    }
  }

  /**
   * Show operator history
   */
  showOperatorHistory() {
    const history = this.operator.actionHistory;
    
    if (history.length === 0) {
      this.chatPanel.addMessage('assistant', '📋 **Operator History**\n\nNo actions performed yet.');
      return;
    }
    
    let historyText = '📋 **Operator History**\n\n';
    
    history.forEach((action, index) => {
      historyText += `**${index + 1}.** ${action.step.action} on ${action.step.target}\n`;
      historyText += `   Time: ${new Date(action.timestamp).toLocaleTimeString()}\n`;
      historyText += `   Result: ${action.result.success ? '✅ Success' : '❌ Failed'}\n\n`;
    });
    
    this.chatPanel.addMessage('assistant', historyText);
  }

  /**
   * Setup keyboard shortcuts
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Ctrl+Shift+O to start operator mode
      if (e.ctrlKey && e.shiftKey && e.key === 'O') {
        e.preventDefault();
        this.startOperatorMode();
      }
      
      // Ctrl+Shift+P to stop operator mode
      if (e.ctrlKey && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        this.stopOperatorMode();
      }
      
      // Ctrl+Shift+H to show history
      if (e.ctrlKey && e.shiftKey && e.key === 'H') {
        e.preventDefault();
        this.showOperatorHistory();
      }
    });
  }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.operatorIntegration = new OperatorIntegration();
  });
} else {
  window.operatorIntegration = new OperatorIntegration();
}
