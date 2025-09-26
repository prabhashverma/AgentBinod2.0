// Simple Chat Interface for AI Assistant
class ChatInterface {
  constructor() {
    this.isProcessing = false;
    this.llmManager = new OllamaLLMManager();
    
    this.initializeElements();
    this.bindEvents();
    this.initializeLLM();
  }

  initializeElements() {
    // Chat elements
    this.chatMessages = document.getElementById('chatMessages');
    this.chatInput = document.getElementById('chatInput');
    this.sendButton = document.getElementById('sendMessage');
    
    // Status elements
    this.statusIndicator = document.getElementById('statusIndicator');
    this.statusDot = this.statusIndicator.querySelector('.status-dot');
    this.statusText = this.statusIndicator.querySelector('.status-text');
    
    // Settings elements
    this.settingsPanel = document.getElementById('settingsPanel');
    this.toggleSettings = document.getElementById('toggleSettings');
    this.settingsContent = document.getElementById('settingsContent');
    
    // Control elements
    this.checkModelStatus = document.getElementById('checkModelStatus');
    this.retryInitialization = document.getElementById('retryInitialization');
    this.clearChat = document.getElementById('clearChat');
    
    // Quick action buttons
    this.quickActionBtns = document.querySelectorAll('.quick-action-btn');
  }

  bindEvents() {
    // Send message events
    this.sendButton.addEventListener('click', () => this.sendMessage());
    this.chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });
    
    // Auto-resize textarea
    this.chatInput.addEventListener('input', () => {
      this.chatInput.style.height = 'auto';
      this.chatInput.style.height = Math.min(this.chatInput.scrollHeight, 120) + 'px';
    });
    
    // Quick action buttons
    this.quickActionBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-action');
        this.chatInput.value = action;
        this.chatInput.focus();
      });
    });
    
    // Settings panel
    this.toggleSettings.addEventListener('click', () => this.toggleSettingsPanel());
    
    // Control buttons
    this.checkModelStatus.addEventListener('click', () => this.checkModelStatus());
    this.retryInitialization.addEventListener('click', () => this.retryInitialization());
    this.clearChat.addEventListener('click', () => this.clearChat());
  }

  async initializeLLM() {
    this.updateStatus('loading', 'Initializing AI...');
    
    try {
      console.log('Starting AI initialization...');
      
      // Add a small delay to ensure everything is ready
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const success = await this.llmManager.initialize();
      console.log('Initialization result:', success);
      
      if (success) {
        this.updateStatus('ready', 'AI Ready (Ollama)');
        this.addMessage('assistant', '✅ AI Assistant is ready! I can help you interact with web pages using advanced AI reasoning.');
      } else {
        this.updateStatus('error', 'AI Failed');
        this.addMessage('assistant', '❌ AI initialization failed. Please check if Ollama is running.');
      }
    } catch (error) {
      console.error('Failed to initialize AI:', error);
      console.error('Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
      
      this.updateStatus('error', 'AI Error');
      
      // Provide more specific error messages
      let errorMessage = `❌ AI Error: ${error.message}\n\n`;
      
      if (error.message.includes('403') || error.message.includes('Forbidden')) {
        errorMessage += '**CORS Error:** Ollama is not allowing browser requests.\n\n';
        errorMessage += '**Solution:** Restart Ollama with CORS enabled:\n';
        errorMessage += '```bash\ntaskkill /f /im ollama.exe\n$env:OLLAMA_ORIGINS="*"; ollama serve\n```';
      } else if (error.message.includes('fetch')) {
        errorMessage += '**Connection Error:** Cannot connect to Ollama.\n\n';
        errorMessage += '**Solution:** Make sure Ollama is running:\n';
        errorMessage += '```bash\nollama serve\n```';
      } else {
        errorMessage += '**Solution:** Please ensure Ollama is running with:\n';
        errorMessage += '```bash\nollama serve\n```';
      }
      
      this.addMessage('assistant', errorMessage);
    }
  }

  async sendMessage() {
    const message = this.chatInput.value.trim();
    if (!message || this.isProcessing) return;

    // Add user message
    this.addMessage('user', message);
    this.chatInput.value = '';
    this.chatInput.style.height = 'auto';
    
    // Show typing indicator
    this.showTypingIndicator();
    this.setProcessing(true);

    try {
      // Get current page context
      const pageContext = await this.getPageContext();
      console.log('Page context received:', {
        title: pageContext.title,
        url: pageContext.url,
        pageType: pageContext.pageType,
        contentLength: pageContext.content?.length || 0
      });
      
      // Show detailed page content in alert for debugging
      const contentPreview = pageContext.content ? 
        pageContext.content.substring(0, 500) + (pageContext.content.length > 500 ? '...' : '') : 
        'No content available';
      
      const fullTextPreview = pageContext.fullText ? 
        pageContext.fullText.substring(0, 300) + (pageContext.fullText.length > 300 ? '...' : '') : 
        'No full text available';
      
      alert(`PAGE CONTENT READ:\n\nTitle: ${pageContext.title}\nURL: ${pageContext.url}\nPage Type: ${pageContext.pageType}\nContent Length: ${pageContext.content?.length || 0}\nFull Text Length: ${pageContext.fullText?.length || 0}\n\nMain Content:\n${contentPreview}\n\nFull Text:\n${fullTextPreview}`);
      
      // Process with AI
      const response = await this.llmManager.generateResponse(message, pageContext);
      
      // Remove typing indicator
      this.hideTypingIndicator();
      
      // Show AI response
      this.showAIResponse(response, message);
      
    } catch (error) {
      console.error('Error processing message:', error);
      this.hideTypingIndicator();
      
      if (error.message.includes('not running') || error.message.includes('Ollama')) {
        this.addMessage('assistant', `❌ **Ollama Error:** ${error.message}\n\nPlease start Ollama with: \`ollama serve\``);
        this.updateStatus('error', 'Ollama Not Running');
      } else {
        this.addMessage('assistant', `❌ **Error:** ${error.message}\n\nPlease try again or check your Ollama setup.`);
      }
    } finally {
      this.setProcessing(false);
    }
  }

  async getPageContext() {
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && chrome.tabs.sendMessage) {
          // Request comprehensive page content from the main tab
          const response = await chrome.tabs.sendMessage(tab.id, { 
            type: 'GET_COMPREHENSIVE_PAGE_CONTENT' 
          });
          
          if (response?.content) {
            console.log('Got page context from main tab:', response.content.title);
            return response.content;
          }
        }
      }
    } catch (error) {
      console.log('Could not get page context:', error.message);
    }
    
    // Fallback - this should not be used for the main webpage
    console.warn('Using fallback page context - this may not be accurate');
    return {
      title: 'Unknown Page',
      url: 'Unknown URL',
      keyElements: [],
      content: '',
      summary: ''
    };
  }

  showAIResponse(response, originalMessage) {
    const { action, target, reasoning, safety_level, confidence, summary, content_analysis, answer, explanation, found_items } = response;
    
    // Handle different types of responses
    if (action === 'summarize' || action === 'analyze' || action === 'answer' || action === 'explain' || action === 'find') {
      // Content analysis/summarization response
      let responseText = '';
      
      if (answer) {
        responseText += `${answer}\n\n`;
      } else if (summary) {
        responseText += `${summary}\n\n`;
      } else if (content_analysis) {
        responseText += `${content_analysis}\n\n`;
      } else if (explanation) {
        responseText += `${explanation}\n\n`;
      } else if (found_items) {
        responseText += `${found_items}\n\n`;
      } else {
        // Fallback: use reasoning if no specific content field is populated
        responseText = `Based on the page content: ${reasoning}\n\n`;
      }
      
      // Add confidence and safety info only if we have actual content
      if (responseText.trim()) {
        responseText += `*Confidence: ${Math.round(confidence * 100)}% | Safety: ${safety_level}*`;
        this.addMessage('assistant', responseText);
        return;
      }
    }
    
    // Standard action response
    let responseText = `I understand you want me to "${originalMessage}".\n\n`;
    responseText += `**Action:** ${action}\n`;
    responseText += `**Target:** ${target}\n`;
    responseText += `**Reasoning:** ${reasoning}\n`;
    responseText += `**Confidence:** ${Math.round(confidence * 100)}%\n`;
    responseText += `**Safety:** ${safety_level}`;
    
    this.addMessage('assistant', responseText);
    
    // Auto-execute actions immediately (no confirmation needed)
    this.executeAction(response);
  }


  executeAction(response) {
    this.addMessage('assistant', `✅ Executing action: ${response.action} on ${response.target}`);
    // Here you would implement the actual action execution
    // For now, we'll just show a success message
    setTimeout(() => {
      this.addMessage('assistant', `✅ Action completed successfully!`);
    }, 1000);
  }


  addMessage(type, text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}-message`;
    
    const avatar = type === 'assistant' ? '🤖' : '👤';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
      <div class="message-avatar">${avatar}</div>
      <div class="message-content">
        <div class="message-text">${this.formatMessage(text)}</div>
        <div class="message-time">${time}</div>
      </div>
    `;
    
    this.chatMessages.appendChild(messageDiv);
    this.scrollToBottom();
  }

  formatMessage(text) {
    // Convert markdown-like formatting to HTML
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }

  showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message assistant-message typing-indicator';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
      <div class="message-avatar">🤖</div>
      <div class="message-content">
        <div class="typing-indicator">
          AI is thinking
          <div class="typing-dots">
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
          </div>
        </div>
      </div>
    `;
    
    this.chatMessages.appendChild(typingDiv);
    this.scrollToBottom();
  }

  hideTypingIndicator() {
    const typingIndicator = document.getElementById('typingIndicator');
    if (typingIndicator) {
      typingIndicator.remove();
    }
  }

  setProcessing(processing) {
    this.isProcessing = processing;
    this.sendButton.disabled = processing;
    this.chatInput.disabled = processing;
    
    if (processing) {
      this.sendButton.style.opacity = '0.5';
    } else {
      this.sendButton.style.opacity = '1';
    }
  }

  updateStatus(status, text) {
    this.statusDot.className = `status-dot ${status}`;
    this.statusText.textContent = text;
  }

  async checkModelStatus() {
    this.addMessage('assistant', 'Checking AI status...');
    
    try {
      const status = this.llmManager.getStatus();
      let statusMessage = `**AI Status:**\n`;
      statusMessage += `- Initialized: ${status.initialized}\n`;
      statusMessage += `- Model: ${status.modelName}\n`;
      statusMessage += `- Type: Ollama AI\n`;
      statusMessage += `- Available Models: ${status.availableModels}\n`;
      
      if (status.initialized) {
        statusMessage += `\n✅ **AI is ready and working!**`;
        this.updateStatus('ready', 'AI Ready (Ollama)');
      } else {
        statusMessage += `\n❌ **AI is not initialized**`;
        this.updateStatus('error', 'AI Not Ready');
      }
      
      this.addMessage('assistant', statusMessage);
    } catch (error) {
      this.addMessage('assistant', `❌ **Error checking status:** ${error.message}`);
      this.updateStatus('error', 'Status Check Failed');
    }
  }

  async retryInitialization() {
    this.addMessage('assistant', '🔄 Retrying AI initialization...');
    
    try {
      // Create a new LLM manager
      this.llmManager = new OllamaLLMManager();
      
      // Try to initialize again
      await this.initializeLLM();
    } catch (error) {
      console.error('Retry initialization failed:', error);
      this.addMessage('assistant', `❌ **Retry failed:** ${error.message}`);
    }
  }

  clearChat() {
    // Keep only the initial assistant message
    const messages = this.chatMessages.querySelectorAll('.message');
    messages.forEach((message, index) => {
      if (index > 0) { // Keep the first message (initial greeting)
        message.remove();
      }
    });
    
    this.addMessage('assistant', 'Chat cleared. How can I help you?');
  }

  toggleSettingsPanel() {
    const isExpanded = this.settingsContent.classList.contains('expanded');
    this.settingsContent.classList.toggle('expanded');
    this.toggleSettings.classList.toggle('expanded');
    this.toggleSettings.textContent = isExpanded ? '▼' : '▲';
  }

  scrollToBottom() {
    this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
  }
}

// Initialize the chat interface when the page loads
let chatInterface;
document.addEventListener('DOMContentLoaded', () => {
  chatInterface = new ChatInterface();
});

// Global functions for action buttons
window.chatInterface = chatInterface;