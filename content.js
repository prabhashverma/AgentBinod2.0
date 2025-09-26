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
          console.log('Content script: Getting comprehensive page content...');
          const content = this.getComprehensivePageContent();
          console.log('Content script: Content extracted successfully:', {
            title: content.title,
            url: content.url,
            pageType: content.pageType,
            contentLength: content.content?.length || 0,
            hasContent: !!content.content,
            contentPreview: content.content ? content.content.substring(0, 100) + '...' : 'No content'
          });
          
          sendResponse({ content: content });
        } catch (error) {
          console.error('Content script: Error getting comprehensive page content:', error);
          sendResponse({ content: null, error: error.message });
        }
        break;
        
      case 'getPageContent':
        try {
          console.log('Content script: Getting page content for modal...');
          const content = this.getComprehensivePageContent();
          console.log('Content script: Page content extracted successfully');
          
          sendResponse({ success: true, data: content });
        } catch (error) {
          console.error('Content script: Error getting page content:', error);
          sendResponse({ success: false, error: error.message });
        }
        return true; // Keep message channel open for async response
        
      case 'EXECUTE_APPROVED_ACTION':
        this.executeApprovedAction();
        break;
        
      case 'EXECUTE_WEB_ACTION':
        this.executeWebAction(message.action, message.target);
        break;
        
      case 'NAVIGATE_PAGE':
        this.navigateToPage(message.url);
        break;
        
      case 'COLLECT_PAGE_DATA':
        this.collectPageData(message.criteria);
        break;
        
      case 'MOUSE_CONTROL':
        this.controlMouse(message.action, message.coordinates);
        break;
        
      case 'KEYBOARD_CONTROL':
        this.controlKeyboard(message.action, message.keys);
        break;
        
      case 'REASONING_TASK':
        this.executeReasoningTask(message.task, message.context);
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
      styles: this.extractStyles(),
      
      // Visual content - NEW
      screenshot: this.captureScreenshot()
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

  // Web interaction methods
  executeWebAction(action, target) {
    try {
      console.log(`Executing web action: ${action} on ${target}`);
      
      switch (action) {
        case 'click':
          this.clickElement(target);
          break;
        case 'type':
          this.typeInElement(target.selector, target.text);
          break;
        case 'scroll':
          this.scrollPage(target.direction, target.amount);
          break;
        case 'wait':
          this.waitForElement(target.selector, target.timeout);
          break;
        case 'extract':
          return this.extractData(target.criteria);
        default:
          throw new Error(`Unknown action: ${action}`);
      }
      
      return { success: true, action: action, target: target };
    } catch (error) {
      console.error('Error executing web action:', error);
      return { success: false, error: error.message };
    }
  }

  clickElement(target) {
    const element = this.findElement(target);
    if (element) {
      element.click();
      console.log(`Clicked element: ${target}`);
    } else {
      throw new Error(`Element not found: ${target}`);
    }
  }

  typeInElement(selector, text) {
    const element = document.querySelector(selector);
    if (element) {
      element.focus();
      element.value = text;
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      console.log(`Typed "${text}" into ${selector}`);
    } else {
      throw new Error(`Input element not found: ${selector}`);
    }
  }

  scrollPage(direction, amount) {
    const scrollAmount = amount || 500;
    if (direction === 'down') {
      window.scrollBy(0, scrollAmount);
    } else if (direction === 'up') {
      window.scrollBy(0, -scrollAmount);
    } else if (direction === 'top') {
      window.scrollTo(0, 0);
    } else if (direction === 'bottom') {
      window.scrollTo(0, document.body.scrollHeight);
    }
    console.log(`Scrolled ${direction} by ${scrollAmount}px`);
  }

  waitForElement(selector, timeout = 5000) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const checkElement = () => {
        const element = document.querySelector(selector);
        if (element) {
          resolve(element);
        } else if (Date.now() - startTime > timeout) {
          reject(new Error(`Element not found within ${timeout}ms: ${selector}`));
        } else {
          setTimeout(checkElement, 100);
        }
      };
      
      checkElement();
    });
  }

  extractData(criteria) {
    const data = [];
    const contentType = criteria.type || 'general';
    
    // Universal content extraction - works for any type of content
    const universalSelectors = [
      // Common content containers
      'article', 'section', '.content', '#content', '.main', '.container',
      // List items and cards
      'li', '.item', '.card', '.entry', '.post', '.tile',
      // Specific data attributes
      '[data-testid]', '[data-id]', '[data-item]', '[data-content]',
      // Common patterns
      '.list-item', '.grid-item', '.row', '.column'
    ];
    
    // Try to find content based on the requested type
    const typeSpecificSelectors = this.getSelectorsForType(contentType);
    const allSelectors = [...typeSpecificSelectors, ...universalSelectors];
    
    allSelectors.forEach(selector => {
      try {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
          if (this.isElementVisible(element) && this.hasSubstantialContent(element)) {
            const extractedItem = this.extractItemData(element, contentType);
            if (extractedItem && Object.keys(extractedItem).length > 0) {
              data.push(extractedItem);
            }
          }
        });
      } catch (error) {
        console.warn(`Error with selector ${selector}:`, error);
      }
    });
    
    // If no specific content found, try pattern matching
    if (data.length === 0) {
      const patternData = this.extractUsingPatterns(contentType);
      data.push(...patternData);
    }
    
    // Remove duplicates and limit results
    return this.removeDuplicates(data).slice(0, 20);
  }

  getSelectorsForType(type) {
    const selectorMap = {
      'jobs': [
        '[data-testid*="job"]', '.job', '.position', '[class*="job"]',
        '.career', '.employment', '.vacancy'
      ],
      'products': [
        '[data-testid*="product"]', '.product', '[class*="product"]',
        '.item', '.listing', '.offer'
      ],
      'reviews': [
        '.review', '[class*="review"]', '[data-testid*="review"]',
        '.testimonial', '[class*="testimonial"]', '[class*="customer"]',
        '.feedback', '[class*="feedback"]', '.rating-item'
      ],
      'news': [
        '.article', '.news', '.story', '.post', '.entry',
        '[class*="article"]', '[class*="news"]', '[class*="story"]'
      ],
      'links': [
        'a[href]', '.link', '.url', '[class*="link"]'
      ],
      'images': [
        'img', '.image', '.photo', '.picture', '[class*="image"]'
      ],
      'general': [
        'p', 'div', 'span', '.text', '.content', '.description'
      ]
    };
    
    return selectorMap[type] || selectorMap['general'];
  }

  extractItemData(element, type) {
    const item = {};
    
    // Extract common fields
    item.text = this.extractTextContent(element);
    item.title = this.extractTitle(element);
    item.url = this.extractUrl(element);
    item.image = this.extractImage(element);
    
    // Extract type-specific fields
    if (type === 'jobs') {
      item.company = this.extractField(element, ['.company', '[class*="company"]', '.employer']);
      item.location = this.extractField(element, ['.location', '[class*="location"]', '.place']);
      item.salary = this.extractField(element, ['.salary', '[class*="salary"]', '.pay', '.wage']);
    } else if (type === 'products') {
      item.name = this.extractField(element, ['.name', '[class*="name"]', '.title']);
      item.price = this.extractField(element, ['.price', '[class*="price"]', '.cost']);
      item.rating = this.extractField(element, ['.rating', '[class*="rating"]', '.stars']);
    } else if (type === 'reviews') {
      item.author = this.extractField(element, ['.author', '.reviewer', '.name', '[class*="author"]']);
      item.rating = this.extractField(element, ['.rating', '.stars', '[class*="rating"]']);
      item.date = this.extractField(element, ['.date', '.time', '[class*="date"]']);
    }
    
    // Clean up empty fields
    Object.keys(item).forEach(key => {
      if (!item[key] || item[key] === 'Not specified' || item[key].trim() === '') {
        delete item[key];
      }
    });
    
    return item;
  }

  extractTextContent(element) {
    const textSelectors = ['p', '.text', '.content', '.description', '.summary'];
    for (const selector of textSelectors) {
      const textEl = element.querySelector(selector);
      if (textEl && textEl.textContent.trim().length > 10) {
        return textEl.textContent.trim();
      }
    }
    return element.textContent.trim().substring(0, 200);
  }

  extractTitle(element) {
    const titleSelectors = ['h1', 'h2', 'h3', '.title', '.heading', '[class*="title"]'];
    for (const selector of titleSelectors) {
      const titleEl = element.querySelector(selector);
      if (titleEl && titleEl.textContent.trim()) {
        return titleEl.textContent.trim();
      }
    }
    return null;
  }

  extractUrl(element) {
    const link = element.querySelector('a[href]');
    return link ? link.href : null;
  }

  extractImage(element) {
    const img = element.querySelector('img[src]');
    return img ? img.src : null;
  }

  extractField(element, selectors) {
    for (const selector of selectors) {
      const fieldEl = element.querySelector(selector);
      if (fieldEl && fieldEl.textContent.trim()) {
        return fieldEl.textContent.trim();
      }
    }
    return null;
  }

  isElementVisible(element) {
    const style = window.getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden' && element.offsetHeight > 0;
  }

  hasSubstantialContent(element) {
    const text = element.textContent.trim();
    return text.length > 20 && text.length < 1000;
  }

  extractUsingPatterns(type) {
    const data = [];
    const allText = document.body.innerText;
    
    if (type === 'reviews') {
      const reviewPattern = /([A-Z][^.!?]*[.!?])\s*[-–]\s*([A-Z][a-z]+\s+[A-Z][a-z]+)/g;
      let match;
      while ((match = reviewPattern.exec(allText)) !== null && data.length < 10) {
        data.push({
          text: match[1],
          author: match[2],
          source: 'pattern-matched'
        });
      }
    }
    
    return data;
  }

  removeDuplicates(data) {
    const seen = new Set();
    return data.filter(item => {
      const key = JSON.stringify(item);
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  navigateToPage(url) {
    if (url) {
      window.location.href = url;
    } else {
      // Find and click next page button
      const nextButton = document.querySelector('a[aria-label*="next"], .next, [class*="next"], button[class*="next"]');
      if (nextButton) {
        nextButton.click();
      } else {
        throw new Error('Next page button not found');
      }
    }
  }

  collectPageData(criteria) {
    const pageData = {
      url: window.location.href,
      title: document.title,
      timestamp: new Date().toISOString(),
      data: this.extractData(criteria)
    };
    
    return pageData;
  }

  findElement(target) {
    // Try multiple selectors to find the element
    const selectors = [
      target,
      `[data-testid="${target}"]`,
      `[aria-label="${target}"]`,
      `[title="${target}"]`,
      `.${target}`,
      `#${target}`
    ];
    
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) return element;
    }
    
    return null;
  }

  // Mouse and keyboard control methods
  controlMouse(action, coordinates) {
    try {
      switch (action) {
        case 'click':
          if (coordinates) {
            this.simulateMouseClick(coordinates.x, coordinates.y);
          } else {
            throw new Error('Coordinates required for mouse click');
          }
          break;
        case 'move':
          if (coordinates) {
            this.simulateMouseMove(coordinates.x, coordinates.y);
          } else {
            throw new Error('Coordinates required for mouse move');
          }
          break;
        case 'scroll':
          this.simulateMouseScroll(coordinates.deltaX || 0, coordinates.deltaY || 0);
          break;
        case 'rightClick':
          if (coordinates) {
            this.simulateRightClick(coordinates.x, coordinates.y);
          } else {
            throw new Error('Coordinates required for right click');
          }
          break;
        default:
          throw new Error(`Unknown mouse action: ${action}`);
      }
      
      return { success: true, action: action, coordinates: coordinates };
    } catch (error) {
      console.error('Error controlling mouse:', error);
      return { success: false, error: error.message };
    }
  }

  controlKeyboard(action, keys) {
    try {
      switch (action) {
        case 'type':
          this.simulateKeyboardType(keys.text || keys);
          break;
        case 'keyPress':
          this.simulateKeyPress(keys.key || keys);
          break;
        case 'keyCombo':
          this.simulateKeyCombo(keys.combo || keys);
          break;
        case 'paste':
          this.simulatePaste(keys.text || keys);
          break;
        default:
          throw new Error(`Unknown keyboard action: ${action}`);
      }
      
      return { success: true, action: action, keys: keys };
    } catch (error) {
      console.error('Error controlling keyboard:', error);
      return { success: false, error: error.message };
    }
  }

  simulateMouseClick(x, y) {
    const element = document.elementFromPoint(x, y);
    if (element) {
      const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        button: 0
      });
      element.dispatchEvent(event);
      console.log(`Mouse clicked at (${x}, ${y}) on element:`, element);
    } else {
      throw new Error(`No element found at coordinates (${x}, ${y})`);
    }
  }

  simulateMouseMove(x, y) {
    const event = new MouseEvent('mousemove', {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y
    });
    document.dispatchEvent(event);
    console.log(`Mouse moved to (${x}, ${y})`);
  }

  simulateMouseScroll(deltaX, deltaY) {
    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaX: deltaX,
      deltaY: deltaY
    });
    document.dispatchEvent(event);
    console.log(`Mouse scrolled by (${deltaX}, ${deltaY})`);
  }

  simulateRightClick(x, y) {
    const element = document.elementFromPoint(x, y);
    if (element) {
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        button: 2
      });
      element.dispatchEvent(event);
      console.log(`Right clicked at (${x}, ${y}) on element:`, element);
    } else {
      throw new Error(`No element found at coordinates (${x}, ${y})`);
    }
  }

  simulateKeyboardType(text) {
    // Focus on the active element or body
    const activeElement = document.activeElement || document.body;
    activeElement.focus();
    
    // Simulate typing character by character
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const keyEvent = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: char,
        code: `Key${char.toUpperCase()}`
      });
      activeElement.dispatchEvent(keyEvent);
      
      const inputEvent = new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: char
      });
      activeElement.dispatchEvent(inputEvent);
    }
    
    console.log(`Typed: "${text}"`);
  }

  simulateKeyPress(key) {
    const activeElement = document.activeElement || document.body;
    activeElement.focus();
    
    const event = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: key,
      code: this.getKeyCode(key)
    });
    activeElement.dispatchEvent(event);
    
    console.log(`Pressed key: ${key}`);
  }

  simulateKeyCombo(combo) {
    const keys = combo.split('+');
    const activeElement = document.activeElement || document.body;
    activeElement.focus();
    
    // Simulate keydown for all keys
    keys.forEach(key => {
      const event = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: key.trim(),
        code: this.getKeyCode(key.trim()),
        ctrlKey: keys.includes('Ctrl'),
        altKey: keys.includes('Alt'),
        shiftKey: keys.includes('Shift'),
        metaKey: keys.includes('Meta')
      });
      activeElement.dispatchEvent(event);
    });
    
    console.log(`Pressed key combo: ${combo}`);
  }

  simulatePaste(text) {
    const activeElement = document.activeElement || document.body;
    activeElement.focus();
    
    // Simulate paste event
    const pasteEvent = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer()
    });
    
    // Set the pasted text
    if (pasteEvent.clipboardData) {
      pasteEvent.clipboardData.setData('text/plain', text);
    }
    
    activeElement.dispatchEvent(pasteEvent);
    
    // Also simulate input event
    const inputEvent = new InputEvent('input', {
      bubbles: true,
      cancelable: true,
      inputType: 'insertFromPaste',
      data: text
    });
    activeElement.dispatchEvent(inputEvent);
    
    console.log(`Pasted: "${text}"`);
  }

  getKeyCode(key) {
    const keyMap = {
      'Enter': 'Enter',
      'Escape': 'Escape',
      'Tab': 'Tab',
      'Space': 'Space',
      'ArrowUp': 'ArrowUp',
      'ArrowDown': 'ArrowDown',
      'ArrowLeft': 'ArrowLeft',
      'ArrowRight': 'ArrowRight',
      'Ctrl': 'ControlLeft',
      'Alt': 'AltLeft',
      'Shift': 'ShiftLeft',
      'Meta': 'MetaLeft'
    };
    
    return keyMap[key] || `Key${key.toUpperCase()}`;
  }

  executeReasoningTask(task, context) {
    try {
      console.log('Executing reasoning task:', task);
      
      // This would integrate with a reasoning engine
      // For now, return a structured response
      const reasoning = {
        task: task,
        context: context,
        steps: [
          '1. Analyzing the task requirements',
          '2. Gathering relevant information',
          '3. Processing the data',
          '4. Formulating a solution',
          '5. Executing the solution'
        ],
        result: 'Task completed with reasoning process'
      };
      
      return { success: true, reasoning: reasoning };
    } catch (error) {
      console.error('Error executing reasoning task:', error);
      return { success: false, error: error.message };
    }
  }

        // NEW: Screenshot capture functionality
        captureScreenshot() {
          try {
            console.log('Capturing screenshot...');
            
            // Use html2canvas library if available, otherwise fallback to canvas
            if (typeof html2canvas !== 'undefined') {
              return this.captureWithHtml2Canvas();
            } else {
              return this.captureWithCanvas();
            }
          } catch (error) {
            console.error('Error capturing screenshot:', error);
            return {
              success: false,
              error: error.message,
              fallback: 'Screenshot capture failed - using text-only analysis'
            };
          }
        }

  captureWithHtml2Canvas() {
    return new Promise((resolve) => {
      html2canvas(document.body, {
        allowTaint: true,
        useCORS: true,
        scale: 0.5, // Reduce size for performance
        width: window.innerWidth,
        height: window.innerHeight,
        scrollX: 0,
        scrollY: 0
      }).then(canvas => {
        const dataURL = canvas.toDataURL('image/jpeg', 0.8);
        resolve({
          success: true,
          dataURL: dataURL,
          width: canvas.width,
          height: canvas.height,
          method: 'html2canvas'
        });
      }).catch(error => {
        console.warn('html2canvas failed, trying fallback:', error);
        resolve(this.captureWithCanvas());
      });
    });
  }

  captureWithCanvas() {
    try {
      // Create a canvas element
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      // Set canvas size to viewport
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      
      // Fill with white background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Try to capture visible content using various methods
      this.drawPageContent(ctx, canvas.width, canvas.height);
      
      const dataURL = canvas.toDataURL('image/jpeg', 0.8);
      return {
        success: true,
        dataURL: dataURL,
        width: canvas.width,
        height: canvas.height,
        method: 'canvas-fallback'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        fallback: 'Canvas capture failed'
      };
    }
  }

  drawPageContent(ctx, width, height) {
    // Draw a representation of the page content
    ctx.fillStyle = '#000000';
    ctx.font = '12px Arial';
    
    // Draw page title
    ctx.fillText(`Page: ${document.title}`, 10, 20);
    ctx.fillText(`URL: ${window.location.href}`, 10, 40);
    
    // Draw some basic page structure
    let y = 60;
    const elements = document.querySelectorAll('h1, h2, h3, p');
    
    for (let i = 0; i < Math.min(elements.length, 20); i++) {
      const element = elements[i];
      if (this.isElementVisible(element)) {
        const text = element.textContent.trim().substring(0, 50);
        if (text) {
          ctx.fillText(text, 10, y);
          y += 20;
        }
      }
    }
  }

  // Alternative screenshot method using browser APIs
  async captureWithBrowserAPI() {
    try {
      // This would require additional permissions in manifest
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.captureVisibleTab) {
        return new Promise((resolve) => {
          chrome.tabs.captureVisibleTab(null, { format: 'jpeg', quality: 80 }, (dataURL) => {
            if (chrome.runtime.lastError) {
              resolve({
                success: false,
                error: chrome.runtime.lastError.message,
                fallback: 'Browser API capture failed'
              });
            } else {
              resolve({
                success: true,
                dataURL: dataURL,
                method: 'browser-api'
              });
            }
          });
        });
      } else {
        throw new Error('Browser API not available');
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
        fallback: 'Browser API capture failed'
      };
    }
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
