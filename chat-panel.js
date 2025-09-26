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
    
    // Modal elements
    this.showExtractedInfo = document.getElementById('showExtractedInfo');
    this.extractedInfoModal = document.getElementById('extractedInfoModal');
    this.closeModal = document.getElementById('closeModal');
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
    
    // Modal events
    this.showExtractedInfo.addEventListener('click', () => this.showExtractedInfoModal());
    this.closeModal.addEventListener('click', () => this.closeExtractedInfoModal());
    
    // Close modal when clicking outside
    this.extractedInfoModal.addEventListener('click', (e) => {
      if (e.target === this.extractedInfoModal) {
        this.closeExtractedInfoModal();
      }
    });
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
      // Check if this is a complex multi-step request
      if (this.isComplexRequest(message)) {
        await this.handleComplexRequest(message);
      } else {
        // Handle simple request
        await this.handleSimpleRequest(message);
      }
      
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

  // Enhanced web interaction methods
  async handleSimpleRequest(message) {
    // Get current page context
    const pageContext = await this.getPageContext();
    console.log('Page context received:', {
      title: pageContext.title,
      url: pageContext.url,
      pageType: pageContext.pageType,
      contentLength: pageContext.content?.length || 0
    });
    
    // Check if we have a connection issue
    if (pageContext.error) {
      this.addMessage('assistant', `I'm having trouble reading this page. ${pageContext.summary}\n\nPlease try refreshing the page and asking again.`);
    this.hideTypingIndicator();
      return;
    }
    
    // Process with AI
    const response = await this.llmManager.generateResponse(message, pageContext);
    
    // Remove typing indicator
    this.hideTypingIndicator();
    
    // Show AI response
    this.showAIResponse(response, message);
  }

  isComplexRequest(message) {
    const complexKeywords = [
      'analyze all', 'collect data', 'go through', 'multiple pages',
      'recommend', 'compare', 'find best', 'search through',
      'navigate', 'crawl', 'extract all'
    ];
    
    return complexKeywords.some(keyword => 
      message.toLowerCase().includes(keyword)
    );
  }

  async handleComplexRequest(message) {
    this.addMessage('assistant', '🤖 I understand you want me to perform a complex analysis. Let me break this down into steps...');
    
    // Get current page context
    const pageContext = await this.getPageContext();
    
    // Use chain-of-thought reasoning for complex requests
    await this.executeReasoningTask(message, pageContext);
  }

  async extractCurrentPageData(pageContext) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const response = await chrome.tabs.sendMessage(tab.id, { 
        type: 'COLLECT_PAGE_DATA',
        criteria: { type: this.detectDataType(pageContext) }
      });
      
      return response?.data || [];
    } catch (error) {
      console.error('Error extracting current page data:', error);
      return [];
    }
  }

  detectDataType(pageContext) {
    const url = pageContext.url?.toLowerCase() || '';
    const title = pageContext.title?.toLowerCase() || '';
    
    if (url.includes('jobs') || url.includes('careers') || title.includes('job')) {
      return 'jobs';
    } else if (url.includes('product') || url.includes('shop') || title.includes('product')) {
      return 'products';
    } else if (url.includes('news') || title.includes('news')) {
      return 'news';
    } else {
      return 'general';
    }
  }

  async collectMultiPageData(message, pageContext) {
    const allData = [];
    let currentPage = 1;
    const maxPages = 5; // Limit to prevent infinite loops
    
    try {
      // Collect data from current page
      const currentData = await this.extractCurrentPageData(pageContext);
      allData.push({ page: currentPage, data: currentData });
      
      // Navigate through additional pages
      while (currentPage < maxPages) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        // Try to navigate to next page
        const navResponse = await chrome.tabs.sendMessage(tab.id, { 
          type: 'NAVIGATE_PAGE'
        });
        
        if (navResponse?.success) {
          // Wait for page to load
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Extract data from new page
          const pageData = await this.extractCurrentPageData(pageContext);
          if (pageData.length > 0) {
            currentPage++;
            allData.push({ page: currentPage, data: pageData });
      } else {
            break; // No more data, stop
          }
      } else {
          break; // Navigation failed, stop
        }
      }
      
    } catch (error) {
      console.error('Error collecting multi-page data:', error);
    }
    
    return allData;
  }

  async analyzeCollectedData(allData, message) {
    // Combine all data
    const combinedData = allData.flatMap(page => page.data);
    
    // Send to AI for analysis
    const analysisPrompt = `Analyze the following collected data and provide insights:

COLLECTED DATA:
${JSON.stringify(combinedData, null, 2)}

USER REQUEST: "${message}"

Please provide:
1. Summary of findings
2. Key insights
3. Recommendations
4. Best options identified`;

    try {
      const response = await this.llmManager.generateResponse(analysisPrompt, {
        title: 'Data Analysis',
        content: JSON.stringify(combinedData),
        url: 'data-analysis'
      });
      
      return response;
    } catch (error) {
      console.error('Error analyzing data:', error);
      return { error: 'Failed to analyze collected data' };
    }
  }

  showRecommendations(analysis, originalMessage) {
    this.hideTypingIndicator();
    
    let responseText = `🎯 **Analysis Complete for: "${originalMessage}"**\n\n`;
    
    if (analysis.answer) {
      responseText += `**📊 Analysis Results:**\n${analysis.answer}\n\n`;
    } else if (analysis.summary) {
      responseText += `**📋 Summary:**\n${analysis.summary}\n\n`;
    } else {
      responseText += `**📈 Data Analysis:**\n${JSON.stringify(analysis, null, 2)}\n\n`;
    }
    
    responseText += `**Confidence:** ${Math.round((analysis.confidence || 0.8) * 100)}%\n`;
    responseText += `**Safety:** ${analysis.safety_level || 'safe'}`;
    
    this.addMessage('assistant', responseText);
  }

  // Chain-of-thought reasoning methods
  async executeReasoningTask(task, context) {
    this.addMessage('assistant', '🧠 **Starting Chain-of-Thought Reasoning...**');
    
    try {
      // Step 1: Analyze the task
      this.addMessage('assistant', '**Step 1: Task Analysis**\nAnalyzing what needs to be accomplished...');
      const taskAnalysis = await this.analyzeTask(task, context);
      
      // Step 2: Gather information
      this.addMessage('assistant', '**Step 2: Information Gathering**\nCollecting relevant data...');
      const information = await this.gatherInformation(taskAnalysis);
      
      // Step 3: Process and reason
      this.addMessage('assistant', '**Step 3: Reasoning Process**\nThinking through the problem step-by-step...');
      const reasoning = await this.processReasoning(information, task);
      
      // Step 4: Execute actions
      this.addMessage('assistant', '**Step 4: Action Execution**\nTaking necessary actions...');
      const results = await this.executeActions(reasoning);
      
      // Step 5: Provide conclusion
      this.addMessage('assistant', '**Step 5: Conclusion**\nSummarizing results and recommendations...');
      this.showReasoningConclusion(reasoning, results, task);
      
    } catch (error) {
      console.error('Error in reasoning task:', error);
      this.addMessage('assistant', `❌ **Reasoning Error:** ${error.message}`);
    }
  }

  async analyzeTask(task, context) {
    const analysisPrompt = `Analyze this task and break it down into steps:

TASK: "${task}"
CONTEXT: ${JSON.stringify(context, null, 2)}

Provide a step-by-step breakdown of what needs to be accomplished.`;

    try {
      const response = await this.llmManager.generateResponse(analysisPrompt, {
        title: 'Task Analysis',
        content: task,
        url: 'task-analysis'
      });
      
      return response;
    } catch (error) {
      console.error('Error analyzing task:', error);
      return { error: 'Failed to analyze task' };
    }
  }

  async gatherInformation(taskAnalysis) {
    // This would gather relevant information based on the task
    const pageContext = await this.getPageContext();
    
    return {
      pageContext: pageContext,
      taskAnalysis: taskAnalysis,
      timestamp: new Date().toISOString()
    };
  }

  async processReasoning(information, task) {
    const reasoningPrompt = `Think through this problem step-by-step:

TASK: "${task}"
INFORMATION: ${JSON.stringify(information, null, 2)}

Provide your reasoning process:
1. What do I know?
2. What do I need to find out?
3. What actions should I take?
4. What are the expected outcomes?
5. What are the potential risks or issues?`;

    try {
      const response = await this.llmManager.generateResponse(reasoningPrompt, {
        title: 'Reasoning Process',
        content: JSON.stringify(information),
        url: 'reasoning'
      });
      
      return response;
    } catch (error) {
      console.error('Error in reasoning process:', error);
      return { error: 'Failed to process reasoning' };
    }
  }

  async executeActions(reasoning) {
    // This would execute the actions determined by the reasoning
    const actions = this.extractActionsFromReasoning(reasoning);
    const results = [];
    
    for (const action of actions) {
      try {
        const result = await this.executeSingleAction(action);
        results.push(result);
      } catch (error) {
        console.error('Error executing action:', error);
        results.push({ error: error.message });
      }
    }
    
    return results;
  }

  extractActionsFromReasoning(reasoning) {
    // Extract actionable steps from the reasoning
    const actions = [];
    
    if (reasoning.answer) {
      // Look for action keywords in the reasoning
      const text = reasoning.answer.toLowerCase();
      
      if (text.includes('click') || text.includes('navigate')) {
        actions.push({ type: 'click', target: 'next page' });
      }
      
      if (text.includes('type') || text.includes('enter')) {
        actions.push({ type: 'type', target: 'search field', text: 'software engineer' });
      }
      
      if (text.includes('scroll') || text.includes('browse')) {
        actions.push({ type: 'scroll', direction: 'down' });
      }
    }
    
    return actions;
  }

  async executeSingleAction(action) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      switch (action.type) {
        case 'click':
          return await chrome.tabs.sendMessage(tab.id, {
            type: 'EXECUTE_WEB_ACTION',
            action: 'click',
            target: action.target
          });
          
        case 'type':
          return await chrome.tabs.sendMessage(tab.id, {
            type: 'EXECUTE_WEB_ACTION',
            action: 'type',
            target: { selector: action.target, text: action.text }
          });
          
        case 'scroll':
          return await chrome.tabs.sendMessage(tab.id, {
            type: 'EXECUTE_WEB_ACTION',
            action: 'scroll',
            target: { direction: action.direction }
          });
          
        case 'mouse':
          return await chrome.tabs.sendMessage(tab.id, {
            type: 'MOUSE_CONTROL',
            action: action.mouseAction,
            coordinates: action.coordinates
          });
          
        case 'keyboard':
          return await chrome.tabs.sendMessage(tab.id, {
            type: 'KEYBOARD_CONTROL',
            action: action.keyboardAction,
            keys: action.keys
          });
          
        default:
          return { error: `Unknown action type: ${action.type}` };
      }
    } catch (error) {
      console.error('Error executing single action:', error);
      return { error: error.message };
    }
  }

  showReasoningConclusion(reasoning, results, task) {
    this.hideTypingIndicator();
    
    let responseText = `🎯 **Chain-of-Thought Reasoning Complete for: "${task}"**\n\n`;
    
    responseText += `**🧠 Reasoning Process:**\n${reasoning.answer || reasoning.summary || 'Reasoning completed'}\n\n`;
    
    responseText += `**⚡ Actions Executed:**\n`;
    results.forEach((result, index) => {
      responseText += `${index + 1}. ${result.success ? '✅' : '❌'} ${result.action || 'Action'} - ${result.success ? 'Success' : result.error}\n`;
    });
    
    responseText += `\n**📊 Final Analysis:**\nBased on my reasoning process and executed actions, here are my conclusions and recommendations.`;
    
    responseText += `\n\n**Confidence:** ${Math.round((reasoning.confidence || 0.8) * 100)}%\n`;
    responseText += `**Safety:** ${reasoning.safety_level || 'safe'}`;
    
    this.addMessage('assistant', responseText);
  }

  async getPageContext() {
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && chrome.tabs.sendMessage) {
          console.log('Requesting page content from tab:', tab.id, tab.url);
          
          // Check if the tab is accessible
          if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
            console.warn('Cannot access this page type:', tab.url);
            return this.getFallbackContext(tab);
          }
          
          try {
            // Request comprehensive page content from the main tab
            console.log('Sending message to tab:', tab.id, 'URL:', tab.url);
            const response = await chrome.tabs.sendMessage(tab.id, { 
              type: 'GET_COMPREHENSIVE_PAGE_CONTENT' 
            });
            
            console.log('Received response from tab:', response);
            
            if (response?.content) {
              console.log('Got page context from main tab:', {
                title: response.content.title,
                url: response.content.url,
                contentLength: response.content.content?.length || 0,
                hasContent: !!response.content.content
              });
              return response.content;
            } else {
              console.error('No content received from tab:', response);
              return this.getFallbackContext(tab);
            }
          } catch (connectionError) {
            console.error('Connection error with content script:', connectionError);
            return this.getFallbackContext(tab);
          }
        }
      }
    } catch (error) {
      console.error('Could not get page context:', error.message);
      console.error('Error details:', error);
    }

    // Fallback - this should not be used for the main webpage
    console.warn('Using fallback page context - this may not be accurate');
    return this.getFallbackContext();
  }

  getFallbackContext(tab = null) {
    return {
      title: tab?.title || 'Unknown Page',
      url: tab?.url || 'Unknown URL',
      keyElements: [],
      content: tab?.title || 'Page content not accessible. Please refresh the page and try again.',
      summary: 'Unable to read page content. The page might not be fully loaded or the content script might not be injected.',
      pageType: 'unknown',
      error: 'Content script not available'
    };
  }

  isInformationRequest(message) {
    const messageLower = message.toLowerCase();
    
    // Information request keywords
    const infoKeywords = [
      'what', 'where', 'when', 'why', 'how', 'who', 'which',
      'summarize', 'summarise', 'explain', 'describe', 'analyze', 'analyse',
      'tell me', 'show me', 'find me', 'get me', 'give me'
    ];
    
    // Action request keywords
    const actionKeywords = [
      'click', 'type', 'navigate', 'scroll', 'press', 'enter',
      'go to', 'open', 'close', 'select', 'choose'
    ];
    
    // Check for information keywords
    const hasInfoKeywords = infoKeywords.some(keyword => 
      messageLower.includes(keyword)
    );
    
    // Check for action keywords
    const hasActionKeywords = actionKeywords.some(keyword => 
      messageLower.includes(keyword)
    );
    
    // If it has info keywords and no action keywords, it's an information request
    return hasInfoKeywords && !hasActionKeywords;
  }

  showAIResponse(response, originalMessage) {
    const { action, target, reasoning, safety_level, confidence, summary, content_analysis, answer, explanation, found_items } = response;
    
    console.log('AI Response:', { action, originalMessage, response });
    
    // Handle content questions (information requests) - NO ACTIONS
    // Check if this is an information request based on the original message
    const isInfoRequest = this.isInformationRequest(originalMessage);
    
    if (action === 'answer' || action === 'summarize' || action === 'analyze' || action === 'explain' || action === 'find' || isInfoRequest) {
      // Content analysis/summarization response - show natural response
      let responseText = '';
      
      if (answer) {
        responseText = answer; // Use the natural answer directly
      } else if (summary) {
        responseText = summary;
      } else if (content_analysis) {
        responseText = content_analysis;
      } else if (explanation) {
        responseText = explanation;
      } else if (found_items) {
        responseText = found_items;
      } else {
        // Fallback: use reasoning if no specific content field is populated
        responseText = reasoning;
      }
      
      // Show the natural response without technical details
      this.addMessage('assistant', responseText);
      return; // Don't execute any actions for content questions
    }
    
    // For action requests, show a more natural response
    let responseText = '';
    
    if (action === 'click') {
      responseText = `I'll click on ${target} for you.`;
    } else if (action === 'type') {
      responseText = `I'll type "${response.suggested_text || 'the text'}" into ${target}.`;
    } else if (action === 'scroll') {
      responseText = `I'll scroll ${target} on the page.`;
    } else if (action === 'extract') {
      responseText = `I'll extract ${target} from the page for you.`;
    } else if (action === 'navigate') {
      responseText = `I'll navigate to ${target}.`;
    } else {
      responseText = `I'll help you with ${originalMessage}.`;
    }
    
    this.addMessage('assistant', responseText);
    
    // Auto-execute actions immediately (no confirmation needed)
    this.executeAction(response);
  }


  async executeAction(response) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      // Check if content script is available
      if (!tab || !tab.id) {
        this.addMessage('assistant', 'Sorry, I can\'t access the current page. Please refresh the page and try again.');
        return;
      }
      
      if (response.action === 'click') {
        try {
          await chrome.tabs.sendMessage(tab.id, {
            type: 'EXECUTE_WEB_ACTION',
            action: 'click',
            target: response.target
          });
          this.addMessage('assistant', `✅ Done! I clicked on ${response.target}.`);
    } catch (error) {
          this.addMessage('assistant', `I tried to click on ${response.target}, but the page might not be ready. Please try refreshing the page.`);
        }
      } else if (response.action === 'type') {
        try {
          await chrome.tabs.sendMessage(tab.id, {
            type: 'EXECUTE_WEB_ACTION',
            action: 'type',
            target: { selector: response.target, text: response.suggested_text }
          });
          this.addMessage('assistant', `✅ Done! I typed "${response.suggested_text}" into ${response.target}.`);
        } catch (error) {
          this.addMessage('assistant', `I tried to type into ${response.target}, but the page might not be ready. Please try refreshing the page.`);
        }
      } else if (response.action === 'scroll') {
        try {
          await chrome.tabs.sendMessage(tab.id, {
            type: 'EXECUTE_WEB_ACTION',
            action: 'scroll',
            target: { direction: 'down' }
          });
          this.addMessage('assistant', `✅ Done! I scrolled down the page.`);
        } catch (error) {
          this.addMessage('assistant', `I tried to scroll the page, but the page might not be ready. Please try refreshing the page.`);
        }
      } else if (response.action === 'extract') {
        try {
          // Extract data and show the results
          const extractResponse = await chrome.tabs.sendMessage(tab.id, {
            type: 'EXECUTE_WEB_ACTION',
            action: 'extract',
            target: { criteria: { type: response.target || 'general' } }
          });
          
          // Show the extracted data in a natural way
          if (extractResponse?.data && extractResponse.data.length > 0) {
            let extractedContent = `Here's what I found on the page:\n\n`;
            extractResponse.data.forEach((item, index) => {
              extractedContent += `**${index + 1}.** `;
              
              // Display the most important fields first
              if (item.text) {
                extractedContent += item.text;
              } else if (item.title) {
                extractedContent += item.title;
              } else if (item.name) {
                extractedContent += item.name;
              }
              
              // Add additional details
              const details = [];
              if (item.author) details.push(`by ${item.author}`);
              if (item.price) details.push(`Price: ${item.price}`);
              if (item.rating) details.push(`Rating: ${item.rating}`);
              if (item.company) details.push(`Company: ${item.company}`);
              if (item.location) details.push(`Location: ${item.location}`);
              
              if (details.length > 0) {
                extractedContent += ` (${details.join(', ')})`;
              }
              
              extractedContent += `\n\n`;
            });
            this.addMessage('assistant', extractedContent);
          } else {
            this.addMessage('assistant', `I couldn't find any ${response.target} on this page. The page might not contain that type of content.`);
          }
        } catch (error) {
          this.addMessage('assistant', `I tried to extract ${response.target} from the page, but the page might not be ready. Please try refreshing the page.`);
        }
      }
    } catch (error) {
      console.error('Error executing action:', error);
      this.addMessage('assistant', `Sorry, I encountered an error: ${error.message}`);
    }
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

  async showExtractedInfoModal() {
    try {
      this.addMessage('assistant', '📊 Extracting page information...');
      
      // First try to inject content script if not present
      await this.ensureContentScriptLoaded();
      
      // Get page content using the content script
      const pageContent = await this.getPageContent();
      
      // Populate modal with extracted data
      this.populateModalContent(pageContent);
      
      // Show modal
      this.extractedInfoModal.style.display = 'block';
      
    } catch (error) {
      console.error('Error extracting page info:', error);
      
      // Try fallback method if content script fails
      try {
        this.addMessage('assistant', '🔄 Content script not available, using fallback method...');
        const fallbackContent = await this.getFallbackPageContent();
        this.populateModalContent(fallbackContent);
        this.extractedInfoModal.style.display = 'block';
      } catch (fallbackError) {
        console.error('Fallback method also failed:', fallbackError);
        this.addMessage('assistant', `❌ **Error extracting page information:** ${error.message}\n\n**Fallback also failed:** ${fallbackError.message}`);
      }
    }
  }

  closeExtractedInfoModal() {
    this.extractedInfoModal.style.display = 'none';
  }

  async ensureContentScriptLoaded() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          // Try to inject content script if not already present
          chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            files: ['content.js']
          }).then(() => {
            console.log('Content script injected successfully');
            // Wait a moment for the script to initialize
            setTimeout(resolve, 2000);
          }).catch((error) => {
            console.log('Content script injection failed:', error);
            // This might fail if script is already loaded, which is fine
            resolve();
          });
        } else {
          reject(new Error('No active tab found'));
        }
      });
    });
  }

  async getPageContent() {
    return new Promise((resolve, reject) => {
      // Set timeout for the request
      const timeout = setTimeout(() => {
        reject(new Error('Request timeout - content script may not be loaded'));
      }, 10000); // 10 second timeout

      // Send message to content script to get page content
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, { action: 'getPageContent' }, (response) => {
            clearTimeout(timeout);
            
            if (chrome.runtime.lastError) {
              console.error('Chrome runtime error:', chrome.runtime.lastError);
              reject(new Error(`Extension error: ${chrome.runtime.lastError.message}`));
            } else if (response && response.success) {
              console.log('Page content received successfully');
              resolve(response.data);
      } else {
              console.error('Failed to get page content:', response);
              reject(new Error(response?.error || 'Failed to get page content'));
      }
          });
    } else {
          clearTimeout(timeout);
          reject(new Error('No active tab found'));
        }
      });
    });
  }

  async getFallbackPageContent() {
    // Fallback method that works without content script
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          // Try to get basic tab information
          chrome.tabs.get(tabs[0].id, (tab) => {
            // Try to capture screenshot using browser API
            this.captureFallbackScreenshot(tabs[0].id).then((screenshotResult) => {
              const fallbackContent = {
                title: tab.title || 'Unknown Page',
                url: tab.url || 'Unknown',
                pageType: this.detectPageType(tab.url),
                content: {
                  title: tab.title || 'No title available',
                  url: tab.url || 'No URL available',
                  status: 'Content script not available - using fallback method',
                  note: 'This is fallback data. Screenshot captured using browser API.'
                },
                keyElements: [],
                screenshot: screenshotResult,
                timestamp: new Date().toISOString(),
                method: 'fallback',
                limitations: [
                  'No page content extraction',
                  'No interactive element detection',
                  'Limited to basic tab information',
                  'Screenshot captured via browser API'
                ]
              };
              resolve(fallbackContent);
            }).catch((error) => {
              // If screenshot fails, still provide basic info
              const fallbackContent = {
                title: tab.title || 'Unknown Page',
                url: tab.url || 'Unknown',
                pageType: this.detectPageType(tab.url),
                content: {
                  title: tab.title || 'No title available',
                  url: tab.url || 'No URL available',
                  status: 'Content script not available - limited information',
                  note: 'This is fallback data. For full page analysis, ensure the content script is loaded.'
                },
                keyElements: [],
                screenshot: {
                  success: false,
                  error: 'Screenshot capture failed: ' + error.message,
                  method: 'fallback'
                },
                timestamp: new Date().toISOString(),
                method: 'fallback',
                limitations: [
                  'No page content extraction',
                  'No screenshot capture',
                  'No interactive element detection',
                  'Limited to basic tab information'
                ]
              };
              resolve(fallbackContent);
            });
          });
        } else {
          resolve({
            title: 'No Active Tab',
            url: 'Unknown',
            pageType: 'general',
            content: {
              title: 'No active tab found',
              url: 'Unknown',
              status: 'No active tab available',
              note: 'Please navigate to a webpage and try again.'
            },
            keyElements: [],
            screenshot: {
              success: false,
              error: 'No active tab',
              method: 'fallback'
            },
            timestamp: new Date().toISOString(),
            method: 'fallback'
          });
        }
      });
    });
  }

  async captureFallbackScreenshot(tabId) {
    return new Promise((resolve) => {
      try {
        chrome.tabs.captureVisibleTab(null, { format: 'jpeg', quality: 80 }, (dataURL) => {
          if (chrome.runtime.lastError) {
            resolve({
              success: false,
              error: chrome.runtime.lastError.message,
              method: 'fallback-browser-api'
            });
          } else {
            resolve({
              success: true,
              dataURL: dataURL,
              method: 'fallback-browser-api'
            });
          }
        });
      } catch (error) {
        resolve({
          success: false,
          error: error.message,
          method: 'fallback-browser-api'
        });
      }
    });
  }

  detectPageType(url) {
    if (!url) return 'unknown';
    
    if (url.includes('google.com')) return 'search';
    if (url.includes('youtube.com')) return 'video';
    if (url.includes('github.com')) return 'code';
    if (url.includes('stackoverflow.com')) return 'forum';
    if (url.includes('wikipedia.org')) return 'encyclopedia';
    if (url.includes('news.') || url.includes('bbc.com') || url.includes('cnn.com')) return 'news';
    if (url.includes('shop') || url.includes('store') || url.includes('amazon.com')) return 'ecommerce';
    if (url.includes('login') || url.includes('signin')) return 'authentication';
    if (url.includes('dashboard') || url.includes('admin')) return 'dashboard';
    
    return 'general';
  }

  populateModalContent(pageContent) {
    // Text Content
    const textContent = document.getElementById('textContent');
    if (pageContent.content) {
      if (typeof pageContent.content === 'string') {
        textContent.innerHTML = `<pre>${pageContent.content}</pre>`;
    } else {
        textContent.innerHTML = `<pre>${JSON.stringify(pageContent.content, null, 2)}</pre>`;
      }
    } else {
      textContent.innerHTML = '<p>No text content available</p>';
    }

    // Screenshot
    const screenshotImage = document.getElementById('screenshotImage');
    const screenshotStatus = document.getElementById('screenshotStatus');
    
    if (pageContent.screenshot && pageContent.screenshot.success && pageContent.screenshot.dataURL) {
      screenshotImage.src = pageContent.screenshot.dataURL;
      screenshotImage.style.display = 'block';
      screenshotStatus.style.display = 'none';
    } else {
      screenshotImage.style.display = 'none';
      screenshotStatus.style.display = 'block';
      screenshotStatus.textContent = pageContent.screenshot?.error || 'No screenshot available';
    }

    // Interactive Elements
    const elementsContent = document.getElementById('elementsContent');
    if (pageContent.keyElements && pageContent.keyElements.length > 0) {
      const elementsHtml = pageContent.keyElements.map(element => 
        `<div style="margin-bottom: 8px; padding: 8px; background: #f8f9fa; border-radius: 4px;">
          <strong>${element.type || element.tagName}:</strong> ${element.description || element.text || 'Element'}
          ${element.selector ? `<br><small>Selector: ${element.selector}</small>` : ''}
        </div>`
      ).join('');
      elementsContent.innerHTML = elementsHtml;
    } else {
      if (pageContent.method === 'fallback') {
        elementsContent.innerHTML = '<p>⚠️ Interactive elements not available in fallback mode</p>';
      } else {
        elementsContent.innerHTML = '<p>No interactive elements found</p>';
      }
    }

    // Page Analysis
    const analysisContent = document.getElementById('analysisContent');
    const analysis = {
      title: pageContent.title || 'Unknown',
      url: pageContent.url || 'Unknown',
      pageType: pageContent.pageType || 'general',
      totalElements: pageContent.keyElements?.length || 0,
      hasScreenshot: pageContent.screenshot?.success || false,
      screenshotMethod: pageContent.screenshot?.method || 'none',
      timestamp: new Date().toISOString(),
      method: pageContent.method || 'content-script',
      limitations: pageContent.limitations || []
    };
    
    analysisContent.innerHTML = `<pre>${JSON.stringify(analysis, null, 2)}</pre>`;
  }
}

// Initialize the chat interface when the page loads
let chatInterface;
document.addEventListener('DOMContentLoaded', () => {
  chatInterface = new ChatInterface();
});

// Global functions for action buttons
window.chatInterface = chatInterface;