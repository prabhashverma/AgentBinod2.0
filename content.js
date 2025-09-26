class DOMAgent {
  constructor() {
    this.isActive = false;
    this.currentTask = '';
    this.observationData = null;
    this.proposedAction = null;
    this.isHighlighting = false;
    this.highlightedElements = new Set();
    this.settings = {
      autoApprove: false,
      requireConfirmation: true,
      logActions: true
    };
    
    // Initialize AI reasoning engine
    if (typeof AIReasoningEngine !== 'undefined') {
      this.reasoningEngine = new AIReasoningEngine();
    } else {
      console.warn('AIReasoningEngine not available, using fallback reasoning');
      this.reasoningEngine = null;
    }
    
    this.initializeOverlay();
    this.bindEvents();
  }

  initializeOverlay() {
    // Create overlay for visual feedback
    this.overlay = document.createElement('div');
    this.overlay.id = 'ai-agent-overlay';
    this.overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 999999;
      background: transparent;
    `;
    document.body.appendChild(this.overlay);
  }

  bindEvents() {
    // Listen for messages from side panel
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        this.handleMessage(message, sender, sendResponse);
        return true; // Keep message channel open for async response
      });
    } else {
      console.warn('Chrome runtime APIs not available in content script context');
    }

    // Listen for DOM changes
    this.observer = new MutationObserver(() => {
      if (this.isActive) {
        this.debouncedObservation();
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'href', 'src']
    });
  }

  handleMessage(message, sender, sendResponse) {
    switch (message.type) {
      case 'START_AGENT_TASK':
        this.startTask(message.task, message.settings);
        break;
        
      case 'STOP_AGENT_TASK':
        this.stopTask();
        break;
        
      case 'GET_PAGE_OBSERVATION':
        sendResponse({ observation: this.getCurrentObservation() });
        break;
        
      case 'GET_COMPREHENSIVE_PAGE_CONTENT':
        try {
          const content = this.getComprehensivePageContent();
          console.log('Sending comprehensive page content:', {
            title: content.title,
            url: content.url,
            pageType: content.pageType,
            contentLength: content.content?.length || 0
          });
          
          // Show content extraction alert
          const contentPreview = content.content ? 
            content.content.substring(0, 300) + (content.content.length > 300 ? '...' : '') : 
            'No content extracted';
          
          alert(`CONTENT SCRIPT EXTRACTED:\n\nTitle: ${content.title}\nURL: ${content.url}\nPage Type: ${content.pageType}\nContent Length: ${content.content?.length || 0}\n\nExtracted Content:\n${contentPreview}`);
          
          sendResponse({ content: content });
        } catch (error) {
          console.error('Error getting comprehensive page content:', error);
          sendResponse({ content: null, error: error.message });
        }
        break;
        
      case 'EXECUTE_APPROVED_ACTION':
        this.executeApprovedAction();
        break;
        
      case 'TOGGLE_ELEMENT_HIGHLIGHTING':
        this.toggleElementHighlighting();
        break;
    }
  }

  startTask(task, settings) {
    this.currentTask = task;
    this.settings = { ...this.settings, ...settings };
    this.isActive = true;
    
    // Initialize AI reasoning with task
    if (this.reasoningEngine) {
      this.reasoningEngine.analyzeTask(task);
    }
    
    this.observePage();
    this.startReasoningLoop();
  }

  stopTask() {
    this.isActive = false;
    this.currentTask = '';
    this.clearHighlights();
  }

  observePage() {
    this.observationData = this.collectPageData();
    
    // Analyze observation with AI reasoning engine
    if (this.reasoningEngine) {
      const relevantElements = this.reasoningEngine.analyzeObservation(this.observationData);
      this.observationData.relevantElements = relevantElements;
    } else {
      // Fallback: basic element analysis
      this.observationData.relevantElements = this.observationData.visibleElements || [];
    }
    
    this.sendObservationToPanel();
  }

  collectPageData() {
    const data = {
      title: document.title,
      url: window.location.href,
      timestamp: Date.now(),
      visibleElements: [],
      keyElements: [],
      forms: [],
      links: [],
      buttons: [],
      inputs: []
    };

    // Get all interactive elements
    const interactiveSelectors = [
      'button', 'input', 'select', 'textarea', 'a[href]', 
      '[onclick]', '[role="button"]', '[tabindex]'
    ];

    interactiveSelectors.forEach(selector => {
      const elements = document.querySelectorAll(selector);
      elements.forEach(el => {
        if (this.isElementVisible(el)) {
          const elementData = this.analyzeElement(el);
          data.visibleElements.push(elementData);
          
          // Categorize elements
          if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') {
            data.buttons.push(elementData);
          } else if (el.tagName === 'A') {
            data.links.push(elementData);
          } else if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) {
            data.inputs.push(elementData);
          }
        }
      });
    });

    // Get forms
    document.querySelectorAll('form').forEach(form => {
      if (this.isElementVisible(form)) {
        data.forms.push(this.analyzeForm(form));
      }
    });

    // Identify key elements based on task context
    data.keyElements = this.identifyKeyElements(data, this.currentTask);

    return data;
  }

  analyzeElement(element) {
    const rect = element.getBoundingClientRect();
    const computedStyle = window.getComputedStyle(element);
    
    return {
      element: element,
      tagName: element.tagName.toLowerCase(),
      id: element.id,
      className: element.className,
      text: element.textContent?.trim().substring(0, 100) || '',
      placeholder: element.placeholder || '',
      type: element.type || '',
      href: element.href || '',
      role: element.getAttribute('role') || '',
      ariaLabel: element.getAttribute('aria-label') || '',
      title: element.title || '',
      rect: {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height
      },
      visible: this.isElementVisible(element),
      clickable: this.isElementClickable(element),
      selectable: this.isElementSelectable(element)
    };
  }

  analyzeForm(form) {
    const inputs = Array.from(form.querySelectorAll('input, select, textarea'));
    return {
      element: form,
      action: form.action,
      method: form.method,
      inputs: inputs.map(input => this.analyzeElement(input)),
      submitButton: form.querySelector('input[type="submit"], button[type="submit"]')
    };
  }

  isElementVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.opacity !== '0' &&
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight &&
      rect.right <= window.innerWidth
    );
  }

  isElementClickable(element) {
    const clickableTags = ['button', 'a', 'input'];
    const clickableRoles = ['button', 'link', 'tab'];
    
    return (
      clickableTags.includes(element.tagName.toLowerCase()) ||
      clickableRoles.includes(element.getAttribute('role')) ||
      element.hasAttribute('onclick') ||
      element.style.cursor === 'pointer' ||
      element.tabIndex >= 0
    );
  }

  isElementSelectable(element) {
    return ['input', 'select', 'textarea'].includes(element.tagName.toLowerCase());
  }

  identifyKeyElements(data, task) {
    const keyElements = [];
    const taskLower = task.toLowerCase();
    
    // Simple keyword matching for common tasks
    const keywords = {
      'login': ['login', 'sign in', 'email', 'password', 'submit'],
      'search': ['search', 'find', 'query', 'lookup'],
      'submit': ['submit', 'send', 'post', 'upload'],
      'click': ['button', 'link', 'click'],
      'fill': ['form', 'input', 'field', 'text']
    };
    
    // Find elements matching task keywords
    Object.entries(keywords).forEach(([taskType, words]) => {
      if (taskLower.includes(taskType)) {
        data.visibleElements.forEach(el => {
          const elText = (el.text + ' ' + el.placeholder + ' ' + el.ariaLabel).toLowerCase();
          if (words.some(word => elText.includes(word))) {
            keyElements.push({
              ...el,
              relevance: taskType,
              confidence: this.calculateRelevance(elText, words)
            });
          }
        });
      }
    });
    
    return keyElements.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
  }

  calculateRelevance(text, keywords) {
    const matches = keywords.filter(keyword => text.includes(keyword)).length;
    return Math.round((matches / keywords.length) * 100);
  }

  sendObservationToPanel() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({
        type: 'PAGE_OBSERVATION',
        observation: this.observationData
      });
    }
  }

  startReasoningLoop() {
    if (!this.isActive) return;
    
    this.reasonAboutTask();
    
    // Continue reasoning every 3 seconds
    setTimeout(() => this.startReasoningLoop(), 3000);
  }

  reasonAboutTask() {
    if (!this.observationData || !this.observationData.relevantElements) {
      return;
    }
    
    if (this.reasoningEngine) {
      // Generate action proposal using AI reasoning engine
      const actionProposal = this.reasoningEngine.generateActionProposal(this.observationData.relevantElements);
      
      if (actionProposal) {
        const reasoning = this.reasoningEngine.generateReasoning(actionProposal);
        this.sendReasoningToPanel(reasoning);
        
        // Propose action if confidence is high enough
        if (reasoning.shouldAct) {
          this.proposeAction(actionProposal);
        }
      }
    } else {
      // Fallback reasoning
      const fallbackReasoning = {
        analysis: 'Basic reasoning mode - AI engine not available',
        nextSteps: 'Manual action review recommended',
        confidence: 0.5,
        shouldAct: false
      };
      this.sendReasoningToPanel(fallbackReasoning);
    }
  }

  generateReasoning() {
    const reasoning = {
      analysis: '',
      nextSteps: '',
      confidence: 0,
      shouldAct: false,
      actionType: null,
      targetElement: null
    };

    if (!this.observationData) {
      reasoning.analysis = 'No observation data available';
      return reasoning;
    }

    // Simple rule-based reasoning (in a real implementation, this would use AI)
    const task = this.currentTask.toLowerCase();
    const elements = this.observationData.visibleElements;
    
    if (task.includes('click')) {
      reasoning.analysis = 'Looking for clickable elements to interact with';
      reasoning.nextSteps = 'Identify the most relevant button or link';
      reasoning.shouldAct = true;
      reasoning.actionType = 'click';
      reasoning.confidence = 70;
      
      // Find best click target
      const clickableElements = elements.filter(el => el.clickable);
      if (clickableElements.length > 0) {
        reasoning.targetElement = clickableElements[0];
        reasoning.confidence = 85;
      }
    } else if (task.includes('search') || task.includes('find')) {
      reasoning.analysis = 'Looking for search functionality';
      reasoning.nextSteps = 'Find search input and submit button';
      reasoning.shouldAct = true;
      reasoning.actionType = 'search';
      reasoning.confidence = 80;
      
      // Find search input
      const searchInputs = elements.filter(el => 
        el.tagName === 'input' && 
        (el.type === 'search' || el.placeholder.toLowerCase().includes('search'))
      );
      if (searchInputs.length > 0) {
        reasoning.targetElement = searchInputs[0];
        reasoning.confidence = 90;
      }
    } else if (task.includes('fill') || task.includes('form')) {
      reasoning.analysis = 'Looking for form fields to fill';
      reasoning.nextSteps = 'Identify form inputs and fill them';
      reasoning.shouldAct = true;
      reasoning.actionType = 'fill';
      reasoning.confidence = 75;
    } else {
      reasoning.analysis = `Analyzing task: "${this.currentTask}"`;
      reasoning.nextSteps = 'Determine appropriate action based on available elements';
      reasoning.confidence = 50;
    }

    return reasoning;
  }

  sendReasoningToPanel(reasoning) {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({
        type: 'AI_REASONING',
        reasoning: reasoning
      });
    }
  }

  proposeAction(actionProposal) {
    if (!actionProposal) return;
    
    this.proposedAction = actionProposal;
    
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({
        type: 'PROPOSED_ACTION',
        action: actionProposal
      });
    }
  }

  generateActionDescription(reasoning) {
    const element = reasoning.targetElement;
    const action = reasoning.actionType;
    
    switch (action) {
      case 'click':
        return `Click on ${element.text || element.placeholder || 'element'} (${element.tagName})`;
      case 'search':
        return `Search for text in ${element.placeholder || 'search field'}`;
      case 'fill':
        return `Fill ${element.placeholder || element.type || 'field'} with appropriate text`;
      default:
        return `Perform ${action} on selected element`;
    }
  }

  assessSafety(action) {
    // Simple safety assessment
    const element = action.target;
    const actionType = action.type;
    
    // High safety actions
    if (actionType === 'search' || actionType === 'fill') {
      return 'safe';
    }
    
    // Check for dangerous elements
    if (element.href && (element.href.includes('delete') || element.href.includes('remove'))) {
      return 'dangerous';
    }
    
    if (element.text && (element.text.toLowerCase().includes('delete') || 
                        element.text.toLowerCase().includes('remove'))) {
      return 'dangerous';
    }
    
    // Default to moderate safety
    return 'moderate';
  }

  executeApprovedAction() {
    if (!this.proposedAction) return;
    
    try {
      const result = this.performAction(this.proposedAction);
      this.sendActionResult(result);
      
      // Record action result in reasoning engine for learning
      if (this.reasoningEngine) {
        this.reasoningEngine.recordActionResult(this.proposedAction, result);
      }
    } catch (error) {
      const errorResult = { success: false, error: error.message };
      this.sendActionResult(errorResult);
      
      // Record error in reasoning engine
      if (this.reasoningEngine) {
        this.reasoningEngine.recordActionResult(this.proposedAction, errorResult);
      }
    }
    
    this.proposedAction = null;
  }

  performAction(action) {
    const element = action.target.element;
    const actionType = action.type;
    
    switch (actionType) {
      case 'click':
        element.click();
        return { success: true, description: `Clicked ${element.tagName}` };
        
      case 'search':
        element.focus();
        element.value = 'test search'; // In real implementation, this would be dynamic
        element.dispatchEvent(new Event('input', { bubbles: true }));
        return { success: true, description: 'Performed search' };
        
      case 'fill':
        element.focus();
        element.value = 'sample text'; // In real implementation, this would be dynamic
        element.dispatchEvent(new Event('input', { bubbles: true }));
        return { success: true, description: 'Filled form field' };
        
      default:
        throw new Error(`Unknown action type: ${actionType}`);
    }
  }

  sendActionResult(result) {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({
        type: 'ACTION_RESULT',
        result: result
      });
    }
  }

  toggleElementHighlighting() {
    this.isHighlighting = !this.isHighlighting;
    
    if (this.isHighlighting) {
      this.highlightInteractiveElements();
    } else {
      this.clearHighlights();
    }
  }

  highlightInteractiveElements() {
    if (!this.observationData) return;
    
    this.clearHighlights();
    
    this.observationData.visibleElements.forEach(elData => {
      const element = elData.element;
      if (element && this.isElementVisible(element)) {
        this.addHighlight(element);
      }
    });
  }

  addHighlight(element) {
    const highlight = document.createElement('div');
    highlight.className = 'ai-agent-highlight';
    highlight.style.cssText = `
      position: absolute;
      border: 2px solid #007bff;
      background: rgba(0, 123, 255, 0.1);
      pointer-events: none;
      z-index: 999998;
      box-sizing: border-box;
    `;
    
    const rect = element.getBoundingClientRect();
    highlight.style.top = `${rect.top}px`;
    highlight.style.left = `${rect.left}px`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
    
    this.overlay.appendChild(highlight);
    this.highlightedElements.add(highlight);
  }

  clearHighlights() {
    this.highlightedElements.forEach(highlight => {
      if (highlight.parentNode) {
        highlight.parentNode.removeChild(highlight);
      }
    });
    this.highlightedElements.clear();
  }

  debouncedObservation() {
    clearTimeout(this.observationTimeout);
    this.observationTimeout = setTimeout(() => {
      if (this.isActive) {
        this.observePage();
      }
    }, 500);
  }

  getCurrentObservation() {
    return {
      title: document.title,
      url: window.location.href,
      visibleElements: this.observationData?.visibleElements?.length || 0,
      keyElements: this.observationData?.keyElements?.slice(0, 3) || []
    };
  }

  getComprehensivePageContent() {
    return {
      title: document.title,
      url: window.location.href,
      timestamp: new Date().toISOString(),
      
      // Main content
      content: this.extractPageText(),
      fullText: this.extractFullPageText(),
      allVisibleText: this.extractAllVisibleText(),
      
      // Interactive elements
      keyElements: this.extractKeyElements(),
      visibleElements: this.getVisibleElements(),
      forms: this.extractForms(),
      buttons: this.extractButtons(),
      inputs: this.extractInputs(),
      
      // Page structure
      headings: this.extractHeadings(),
      links: this.extractLinks(),
      images: this.extractImages(),
      tables: this.extractTables(),
      lists: this.extractLists(),
      
      // Content analysis
      paragraphs: this.extractParagraphs(),
      sections: this.extractSections(),
      navigation: this.extractNavigation(),
      
      // DOM structure
      domStructure: this.extractDOMStructure(),
      cssClasses: this.extractCSSClasses(),
      dataAttributes: this.extractDataAttributes(),
      
      // Metadata
      meta: this.extractMetaData(),
      schema: this.extractSchemaMarkup(),
      
      // Page characteristics
      pageType: this.detectPageType(),
      language: document.documentElement.lang || 'en',
      wordCount: this.countWords(),
      readingTime: this.estimateReadingTime(),
      
      // Technical details
      viewport: this.getViewportInfo(),
      scripts: this.extractScripts(),
      styles: this.extractStyles()
    };
  }

  extractPageText() {
    // Comprehensive content extraction for any website
    const contentSelectors = [
      // Common content areas
      'main', 'article', '.content', '#content', 
      '.main-content', '.post-content', '.entry-content',
      // Social media specific
      '[data-testid="post_message"]', // Facebook posts
      '[data-testid="tweet"]', // Twitter tweets
      '.post', '.status', '.update', '.feed-item',
      // News and blog content
      '.article-body', '.post-body', '.entry-content',
      '.story-content', '.news-content', '.blog-content',
      // Generic content containers
      '.container', '.wrapper', '.page-content',
      // Specific to common frameworks
      '[role="main"]', '[role="article"]', '[role="contentinfo"]'
    ];
    
    let mainContent = '';
    
    // Try to find the main content area
    for (const selector of contentSelectors) {
      const element = document.querySelector(selector);
      if (element && this.isElementVisible(element)) {
        const text = element.innerText || element.textContent;
        if (text && text.length > mainContent.length) {
          mainContent = text;
        }
      }
    }
    
    // If no specific content area found, get all visible text
    if (!mainContent || mainContent.length < 100) {
      mainContent = this.extractAllVisibleText();
    }
    
    // Clean up text
    return mainContent
      .replace(/\s+/g, ' ')
      .replace(/\n\s*\n/g, '\n')
      .trim()
      .substring(0, 5000); // Increased limit for comprehensive content
  }

  extractFullPageText() {
    // Get ALL text content including navigation, headers, footers
    const allText = document.body.innerText || document.body.textContent;
    return allText
      .replace(/\s+/g, ' ')
      .replace(/\n\s*\n/g, '\n')
      .trim()
      .substring(0, 10000); // Increased for comprehensive analysis
  }

  extractAllVisibleText() {
    // Extract text from all visible elements, organized by type
    const visibleElements = [];
    
    // Get all text-containing elements
    const textElements = document.querySelectorAll('p, div, span, h1, h2, h3, h4, h5, h6, li, td, th, a, button, label');
    
    textElements.forEach(element => {
      if (this.isElementVisible(element)) {
        const text = element.innerText?.trim() || element.textContent?.trim();
        if (text && text.length > 3) { // Only meaningful text
          visibleElements.push({
            tag: element.tagName.toLowerCase(),
            text: text,
            className: element.className,
            id: element.id
          });
        }
      }
    });
    
    // Sort by importance and combine
    const importantElements = visibleElements.filter(el => 
      ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'article', 'main'].includes(el.tag)
    );
    
    const otherElements = visibleElements.filter(el => 
      !['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'article', 'main'].includes(el.tag)
    );
    
    // Combine important elements first, then others
    const allText = [...importantElements, ...otherElements]
      .map(el => el.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    
    return allText.substring(0, 8000);
  }

  extractKeyElements() {
    const elements = [];
    const selectors = [
      // Standard interactive elements
      'button', 'a', 'input', 'select', 'textarea',
      // Clickable elements
      '[onclick]', '[role="button"]', '[tabindex]',
      // Social media specific
      '[data-testid*="button"]', '[data-testid*="link"]',
      '[aria-label]', '[title]',
      // Common interactive patterns
      '.btn', '.button', '.link', '.clickable',
      // Form elements
      'label', 'fieldset', 'legend'
    ];
    
    selectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(el => {
        if (this.isElementVisible(el)) {
          const text = el.innerText?.trim() || el.value || el.placeholder || el.getAttribute('aria-label') || '';
          if (text) { // Only include elements with text
            elements.push({
              tagName: el.tagName.toLowerCase(),
              text: text,
              type: el.type || '',
              href: el.href || '',
              className: el.className,
              id: el.id,
              clickable: true,
              description: this.getElementDescription(el),
              role: el.getAttribute('role') || '',
              ariaLabel: el.getAttribute('aria-label') || ''
            });
          }
        }
      });
    });
    
    // Remove duplicates and sort by importance
    const uniqueElements = elements.filter((el, index, arr) => 
      arr.findIndex(e => e.text === el.text && e.tagName === el.tagName) === index
    );
    
    return uniqueElements.slice(0, 30); // Increased limit for comprehensive coverage
  }

  getVisibleElements() {
    return this.extractKeyElements();
  }

  extractHeadings() {
    const headings = [];
    document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(heading => {
      headings.push({
        level: parseInt(heading.tagName[1]),
        text: heading.innerText?.trim(),
        id: heading.id
      });
    });
    return headings;
  }

  extractLinks() {
    const links = [];
    document.querySelectorAll('a[href]').forEach(link => {
      if (this.isElementVisible(link)) {
        links.push({
          text: link.innerText?.trim(),
          href: link.href,
          external: !link.href.startsWith(window.location.origin)
        });
      }
    });
    return links.slice(0, 10); // Limit to 10 links
  }

  extractMetaData() {
    const meta = {};
    
    // Get meta description
    const description = document.querySelector('meta[name="description"]');
    if (description) meta.description = description.content;
    
    // Get meta keywords
    const keywords = document.querySelector('meta[name="keywords"]');
    if (keywords) meta.keywords = keywords.content;
    
    // Get Open Graph data
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) meta.ogTitle = ogTitle.content;
    
    const ogDescription = document.querySelector('meta[property="og:description"]');
    if (ogDescription) meta.ogDescription = ogDescription.content;
    
    return meta;
  }

  isElementVisible(element) {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && 
           rect.top < window.innerHeight && rect.bottom > 0;
  }

  getElementDescription(element) {
    const text = element.innerText?.trim() || element.value || element.placeholder || '';
    const type = element.type || element.tagName.toLowerCase();
    return `${type}: ${text}`;
  }

  // Enhanced content extraction methods
  extractForms() {
    const forms = [];
    document.querySelectorAll('form').forEach(form => {
      const inputs = [];
      form.querySelectorAll('input, select, textarea').forEach(input => {
        inputs.push({
          type: input.type || input.tagName.toLowerCase(),
          name: input.name || '',
          placeholder: input.placeholder || '',
          required: input.required || false
        });
      });
      
      forms.push({
        action: form.action || '',
        method: form.method || 'get',
        inputs: inputs,
        submitButton: form.querySelector('input[type="submit"], button[type="submit"]')?.textContent || ''
      });
    });
    return forms;
  }

  extractButtons() {
    const buttons = [];
    document.querySelectorAll('button, input[type="button"], input[type="submit"], [role="button"]').forEach(btn => {
      if (this.isElementVisible(btn)) {
        buttons.push({
          text: btn.innerText?.trim() || btn.value || '',
          type: btn.type || 'button',
          className: btn.className,
          id: btn.id,
          onclick: btn.onclick ? 'has onclick' : ''
        });
      }
    });
    return buttons;
  }

  extractInputs() {
    const inputs = [];
    document.querySelectorAll('input, select, textarea').forEach(input => {
      if (this.isElementVisible(input)) {
        inputs.push({
          type: input.type || input.tagName.toLowerCase(),
          name: input.name || '',
          placeholder: input.placeholder || '',
          value: input.value || '',
          required: input.required || false,
          id: input.id || ''
        });
      }
    });
    return inputs;
  }

  extractImages() {
    const images = [];
    document.querySelectorAll('img').forEach(img => {
      if (this.isElementVisible(img)) {
        images.push({
          src: img.src,
          alt: img.alt || '',
          title: img.title || '',
          width: img.width,
          height: img.height
        });
      }
    });
    return images.slice(0, 10); // Limit to 10 images
  }

  extractTables() {
    const tables = [];
    document.querySelectorAll('table').forEach(table => {
      if (this.isElementVisible(table)) {
        const headers = [];
        const rows = [];
        
        // Extract headers
        table.querySelectorAll('th').forEach(th => {
          headers.push(th.innerText?.trim());
        });
        
        // Extract first few rows
        table.querySelectorAll('tr').slice(0, 5).forEach(tr => {
          const row = [];
          tr.querySelectorAll('td').forEach(td => {
            row.push(td.innerText?.trim());
          });
          if (row.length > 0) rows.push(row);
        });
        
        tables.push({
          headers: headers,
          rows: rows,
          caption: table.querySelector('caption')?.innerText?.trim() || ''
        });
      }
    });
    return tables;
  }

  extractLists() {
    const lists = [];
    document.querySelectorAll('ul, ol').forEach(list => {
      if (this.isElementVisible(list)) {
        const items = [];
        list.querySelectorAll('li').forEach(li => {
          items.push(li.innerText?.trim());
        });
        
        lists.push({
          type: list.tagName.toLowerCase(),
          items: items.slice(0, 10) // Limit to 10 items
        });
      }
    });
    return lists;
  }

  extractParagraphs() {
    const paragraphs = [];
    document.querySelectorAll('p').forEach(p => {
      const text = p.innerText?.trim();
      if (text && text.length > 20) { // Only meaningful paragraphs
        paragraphs.push({
          text: text,
          wordCount: text.split(' ').length
        });
      }
    });
    return paragraphs.slice(0, 20); // Limit to 20 paragraphs
  }

  extractSections() {
    const sections = [];
    const sectionSelectors = ['section', 'article', 'div[class*="section"]', 'div[class*="content"]'];
    
    sectionSelectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(section => {
        if (this.isElementVisible(section)) {
          const heading = section.querySelector('h1, h2, h3, h4, h5, h6');
          sections.push({
            tag: section.tagName.toLowerCase(),
            className: section.className,
            heading: heading?.innerText?.trim() || '',
            text: section.innerText?.trim().substring(0, 500) || ''
          });
        }
      });
    });
    
    return sections.slice(0, 15); // Limit to 15 sections
  }

  extractNavigation() {
    const nav = [];
    document.querySelectorAll('nav, [role="navigation"], .nav, .navigation, .menu').forEach(navEl => {
      const links = [];
      navEl.querySelectorAll('a').forEach(link => {
        links.push({
          text: link.innerText?.trim(),
          href: link.href,
          active: link.classList.contains('active') || link.getAttribute('aria-current') === 'page'
        });
      });
      
      nav.push({
        type: navEl.tagName.toLowerCase(),
        className: navEl.className,
        links: links
      });
    });
    return nav;
  }

  extractSchemaMarkup() {
    const schema = [];
    document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
      try {
        const data = JSON.parse(script.textContent);
        schema.push(data);
      } catch (e) {
        // Invalid JSON, skip
      }
    });
    return schema;
  }

  detectPageType() {
    const url = window.location.href.toLowerCase();
    const title = document.title.toLowerCase();
    
    // Social media platforms
    if (url.includes('facebook.com') || url.includes('fb.com')) return 'facebook';
    if (url.includes('twitter.com') || url.includes('x.com')) return 'twitter';
    if (url.includes('instagram.com')) return 'instagram';
    if (url.includes('linkedin.com')) return 'linkedin';
    if (url.includes('youtube.com')) return 'youtube';
    if (url.includes('tiktok.com')) return 'tiktok';
    if (url.includes('reddit.com')) return 'reddit';
    
    // E-commerce
    if (url.includes('/product') || title.includes('product')) return 'product';
    if (url.includes('/checkout') || title.includes('checkout')) return 'checkout';
    
    // Content pages
    if (url.includes('/article') || title.includes('article')) return 'article';
    if (url.includes('/blog') || title.includes('blog')) return 'blog';
    if (url.includes('/news') || title.includes('news')) return 'news';
    
    // Functional pages
    if (url.includes('/login') || title.includes('login')) return 'login';
    if (url.includes('/signup') || title.includes('signup')) return 'signup';
    if (url.includes('/search') || title.includes('search')) return 'search';
    if (document.querySelector('form')) return 'form';
    if (document.querySelector('table')) return 'data';
    
    return 'general';
  }

  countWords() {
    const text = document.body.innerText || document.body.textContent;
    return text.trim().split(/\s+/).length;
  }

  estimateReadingTime() {
    const wordsPerMinute = 200;
    const wordCount = this.countWords();
    return Math.ceil(wordCount / wordsPerMinute);
  }

  // Enhanced DOM analysis methods
  extractDOMStructure() {
    const structure = {
      totalElements: document.querySelectorAll('*').length,
      visibleElements: document.querySelectorAll('*').length,
      textNodes: 0,
      elementTypes: {}
    };
    
    // Count element types
    document.querySelectorAll('*').forEach(el => {
      const tag = el.tagName.toLowerCase();
      structure.elementTypes[tag] = (structure.elementTypes[tag] || 0) + 1;
    });
    
    return structure;
  }

  extractCSSClasses() {
    const classes = new Set();
    document.querySelectorAll('*').forEach(el => {
      if (el.className && typeof el.className === 'string') {
        el.className.split(' ').forEach(cls => {
          if (cls.trim()) classes.add(cls.trim());
        });
      }
    });
    return Array.from(classes).slice(0, 50); // Limit to 50 most common classes
  }

  extractDataAttributes() {
    const dataAttrs = new Set();
    document.querySelectorAll('*').forEach(el => {
      Array.from(el.attributes).forEach(attr => {
        if (attr.name.startsWith('data-')) {
          dataAttrs.add(attr.name);
        }
      });
    });
    return Array.from(dataAttrs).slice(0, 30);
  }

  getViewportInfo() {
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
      userAgent: navigator.userAgent.substring(0, 100) // Truncated for privacy
    };
  }

  extractScripts() {
    const scripts = [];
    document.querySelectorAll('script').forEach(script => {
      if (script.src) {
        scripts.push({
          src: script.src,
          type: script.type || 'text/javascript'
        });
      }
    });
    return scripts.slice(0, 10);
  }

  extractStyles() {
    const styles = [];
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(style => {
      if (style.href) {
        styles.push({ href: style.href, type: 'external' });
      } else if (style.textContent) {
        styles.push({ 
          type: 'inline', 
          content: style.textContent.substring(0, 200) + '...' 
        });
      }
    });
    return styles.slice(0, 10);
  }
}

// Initialize the DOM agent only in appropriate contexts
if (typeof window !== 'undefined' && document.body) {
  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      const domAgent = new DOMAgent();
    });
  } else {
    const domAgent = new DOMAgent();
  }
} else {
  console.warn('DOMAgent: Not in a valid web page context');
}
