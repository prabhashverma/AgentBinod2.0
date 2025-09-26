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
