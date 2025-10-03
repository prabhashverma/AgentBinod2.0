/**
 * OpenAI Operator - Full Browser Control Agent
 * Takes complete control of browser interactions including clicking, scrolling, typing
 */

class OpenAIOperator {
  constructor() {
    this.isActive = false;
    this.currentTask = null;
    this.actionHistory = [];
    this.visualContext = null;
    this.browserReasoning = null;
    this.llmManager = null;
    this.overlay = null;
    
    // Action execution settings
    this.actionDelay = 1000; // 1 second between actions
    this.maxRetries = 3;
    this.confidenceThreshold = 0.8;
    
    // Visual understanding
    this.elementDetection = new ElementDetector();
    this.visualAnalyzer = new VisualAnalyzer();
    
    this.initialize();
  }

  async initialize() {
    console.log('🤖 Initializing OpenAI Operator...');
    
    // Initialize dependencies
    this.browserReasoning = new BrowserReasoning();
    this.llmManager = new OllamaLLMManager();
    
    // Create visual overlay for user feedback
    this.createVisualOverlay();
    
    // Set up event listeners
    this.setupEventListeners();
    
    console.log('✅ OpenAI Operator ready!');
  }

  /**
   * Main entry point - takes a natural language task and executes it
   */
  async executeTask(task, options = {}) {
    try {
      this.isActive = true;
      this.currentTask = task;
      this.actionHistory = [];
      
      console.log(`🎯 Starting task: "${task}"`);
      
      // Step 1: Capture current visual state
      this.visualContext = await this.captureVisualContext();
      
      // Step 2: Analyze task and create execution plan
      const executionPlan = await this.planExecution(task);
      
      // Step 3: Execute the plan step by step
      const results = await this.executePlan(executionPlan);
      
      // Step 4: Validate results
      const validation = await this.validateResults(results, task);
      
      return {
        success: true,
        task: task,
        plan: executionPlan,
        results: results,
        validation: validation,
        actionHistory: this.actionHistory
      };
      
    } catch (error) {
      console.error('❌ Task execution failed:', error);
      return {
        success: false,
        task: task,
        error: error.message,
        actionHistory: this.actionHistory
      };
    } finally {
      this.isActive = false;
      this.cleanup();
    }
  }

  /**
   * Capture comprehensive visual context of current page
   */
  async captureVisualContext() {
    console.log('📸 Capturing visual context...');
    
    const context = {
      timestamp: new Date().toISOString(),
      url: window.location.href,
      title: document.title,
      
      // Visual data
      screenshot: await this.takeScreenshot(),
      
      // DOM analysis
      elements: this.elementDetection.detectAllElements(),
      interactiveElements: this.elementDetection.detectInteractiveElements(),
      
      // Content analysis
      content: this.extractPageContent(),
      structure: this.analyzePageStructure(),
      
      // Visual understanding
      visualAnalysis: await this.visualAnalyzer.analyzeScreenshot(this.screenshot),
      
      // Accessibility
      accessibility: this.analyzeAccessibility()
    };
    
    return context;
  }

  /**
   * Create execution plan using AI reasoning
   */
  async planExecution(task) {
    console.log('🧠 Planning execution...');
    
    // Ensure we have visual context
    if (!this.visualContext) {
      console.log('📸 Capturing visual context for planning...');
      this.visualContext = await this.captureVisualContext();
    }
    
    const planningPrompt = `
You are an AI operator that can control web browsers. Given this task and current page context, create a detailed execution plan.

TASK: "${task}"

CURRENT PAGE CONTEXT:
URL: ${this.visualContext?.url || 'unknown'}
Title: ${this.visualContext?.title || 'unknown'}
Visible Elements: ${JSON.stringify(this.visualContext.interactiveElements, null, 2)}
Page Content: ${JSON.stringify(this.visualContext.content, null, 2)}

Create a step-by-step plan with:
1. Clear actions (click, scroll, type, wait)
2. Target elements (with selectors and descriptions)
3. Expected outcomes
4. Fallback strategies

Respond with a JSON plan in this format:
{
  "steps": [
    {
      "action": "click|scroll|type|wait|navigate",
      "target": "element selector or description",
      "value": "text to type (if applicable)",
      "reasoning": "why this action is needed",
      "expectedOutcome": "what should happen",
      "fallback": "alternative if this fails"
    }
  ],
  "estimatedTime": "X seconds",
  "confidence": 0.95
}
`;

    const response = await this.llmManager.sendMessage(planningPrompt);
    return JSON.parse(response);
  }

  /**
   * Execute the planned steps
   */
  async executePlan(plan) {
    console.log('⚡ Executing plan...');
    const results = [];
    
    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];
      console.log(`🔄 Step ${i + 1}: ${step.action} on ${step.target}`);
      
      try {
        const result = await this.executeStep(step);
        results.push(result);
        
        // Wait between actions for stability
        await this.wait(this.actionDelay);
        
        // Update visual context after each action
        if (step.action !== 'wait') {
          this.visualContext = await this.captureVisualContext();
        }
        
      } catch (error) {
        console.error(`❌ Step ${i + 1} failed:`, error);
        
        // Try fallback if available
        if (step.fallback) {
          console.log('🔄 Trying fallback...');
          const fallbackResult = await this.executeStep({
            ...step,
            target: step.fallback
          });
          results.push(fallbackResult);
        } else {
          throw error;
        }
      }
    }
    
    return results;
  }

  /**
   * Execute a single action step
   */
  async executeStep(step) {
    const action = step.action.toLowerCase();
    const target = step.target;
    const value = step.value;
    
    let result;
    
    switch (action) {
      case 'click':
        result = await this.clickElement(target);
        break;
        
      case 'scroll':
        result = await this.scrollToElement(target);
        break;
        
      case 'type':
        result = await this.typeText(target, value);
        break;
        
      case 'wait':
        result = await this.wait(parseInt(value) || 2000);
        break;
        
      case 'navigate':
        result = await this.navigateToUrl(target);
        break;
        
      default:
        throw new Error(`Unknown action: ${action}`);
    }
    
    // Record action in history
    this.actionHistory.push({
      timestamp: new Date().toISOString(),
      step: step,
      result: result,
      screenshot: await this.takeScreenshot()
    });
    
    return result;
  }

  /**
   * Click on an element
   */
  async clickElement(target) {
    console.log(`🖱️ Clicking: ${target}`);
    
    // Find element using multiple strategies
    const element = await this.findElement(target);
    
    if (!element) {
      throw new Error(`Element not found: ${target}`);
    }
    
    // Ensure element is visible and clickable
    await this.ensureElementVisible(element);
    
    // Highlight element for user feedback
    this.highlightElement(element);
    
    // Click the element
    element.click();
    
    // Wait for any resulting navigation or changes
    await this.wait(500);
    
    return {
      success: true,
      action: 'click',
      target: target,
      element: this.getElementInfo(element)
    };
  }

  /**
   * Scroll to an element or position
   */
  async scrollToElement(target) {
    console.log(`📜 Scrolling to: ${target}`);
    
    if (target === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (target === 'bottom') {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    } else {
      // Try to find element and scroll to it
      const element = await this.findElement(target);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        // Parse as coordinates
        const coords = this.parseCoordinates(target);
        if (coords) {
          window.scrollTo({ top: coords.y, left: coords.x, behavior: 'smooth' });
        }
      }
    }
    
    // Wait for scroll to complete
    await this.wait(1000);
    
    return {
      success: true,
      action: 'scroll',
      target: target,
      position: { x: window.scrollX, y: window.scrollY }
    };
  }

  /**
   * Type text into an input field
   */
  async typeText(target, text) {
    console.log(`⌨️ Typing "${text}" into: ${target}`);
    
    const element = await this.findElement(target);
    
    if (!element) {
      throw new Error(`Input element not found: ${target}`);
    }
    
    // Ensure element is focused
    element.focus();
    
    // Clear existing content
    element.value = '';
    
    // Type text character by character for realism
    for (const char of text) {
      element.value += char;
      element.dispatchEvent(new Event('input', { bubbles: true }));
      await this.wait(50);
    }
    
    // Trigger change event
    element.dispatchEvent(new Event('change', { bubbles: true }));
    
    return {
      success: true,
      action: 'type',
      target: target,
      text: text,
      element: this.getElementInfo(element)
    };
  }

  /**
   * Find element using multiple strategies
   */
  async findElement(target) {
    let element = null;
    
    // Strategy 1: Direct selector
    try {
      element = document.querySelector(target);
    } catch (e) {
      // Invalid selector, continue to next strategy
    }
    
    // Strategy 2: Text content search
    if (!element) {
      element = this.findElementByText(target);
    }
    
    // Strategy 3: Visual analysis
    if (!element) {
      element = await this.findElementByVisualAnalysis(target);
    }
    
    // Strategy 4: AI-powered element discovery
    if (!element) {
      element = await this.findElementByAI(target);
    }
    
    return element;
  }

  /**
   * Find element by text content
   */
  findElementByText(text) {
    const elements = document.querySelectorAll('*');
    
    for (const element of elements) {
      if (element.textContent.trim().toLowerCase().includes(text.toLowerCase())) {
        // Check if element is interactive
        if (this.isInteractiveElement(element)) {
          return element;
        }
      }
    }
    
    return null;
  }

  /**
   * Find element using visual analysis
   */
  async findElementByVisualAnalysis(description) {
    // Use visual analysis to find elements matching description
    const analysisPrompt = `
Find the element that matches this description: "${description}"

Current page elements:
${JSON.stringify(this.visualContext.interactiveElements, null, 2)}

Provide the CSS selector for the most likely match.
`;
    
    const response = await this.llmManager.sendMessage(analysisPrompt);
    const selector = response.trim();
    
    try {
      return document.querySelector(selector);
    } catch (e) {
      return null;
    }
  }

  /**
   * Find element using AI reasoning
   */
  async findElementByAI(description) {
    const aiPrompt = `
You are analyzing a webpage to find an element. 

Description: "${description}"
Page context: ${JSON.stringify(this.visualContext.content, null, 2)}

Based on the page content and structure, what CSS selector would find the element described?
Respond with just the CSS selector, nothing else.
`;
    
    const response = await this.llmManager.sendMessage(aiPrompt);
    const selector = response.trim();
    
    try {
      return document.querySelector(selector);
    } catch (e) {
      return null;
    }
  }

  /**
   * Check if element is interactive
   */
  isInteractiveElement(element) {
    const interactiveTags = ['button', 'a', 'input', 'select', 'textarea', 'label'];
    const interactiveTypes = ['button', 'submit', 'reset'];
    
    return (
      interactiveTags.includes(element.tagName.toLowerCase()) ||
      interactiveTypes.includes(element.type) ||
      element.onclick ||
      element.getAttribute('role') === 'button' ||
      element.getAttribute('tabindex') !== null
    );
  }

  /**
   * Ensure element is visible and clickable
   */
  async ensureElementVisible(element) {
    const rect = element.getBoundingClientRect();
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight
    };
    
    // Check if element is in viewport
    if (rect.top < 0 || rect.bottom > viewport.height || 
        rect.left < 0 || rect.right > viewport.width) {
      
      // Scroll element into view
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await this.wait(1000);
    }
    
    // Check if element is covered by other elements
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const topElement = document.elementFromPoint(centerX, centerY);
    
    if (topElement !== element) {
      // Element is covered, try to remove overlay or scroll
      console.log('⚠️ Element is covered by another element');
    }
  }

  /**
   * Take screenshot of current page
   */
  async takeScreenshot() {
    // This would integrate with your existing screenshot functionality
    return new Promise((resolve) => {
      // Use html2canvas or similar library
      // For now, return a placeholder
      resolve({
        dataURL: 'data:image/png;base64,placeholder',
        timestamp: new Date().toISOString()
      });
    });
  }

  /**
   * Create visual overlay for user feedback
   */
  createVisualOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'openai-operator-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 999999;
      background: rgba(0, 0, 0, 0.1);
    `;
    
    document.body.appendChild(overlay);
    this.overlay = overlay;
  }

  /**
   * Highlight element for user feedback
   */
  highlightElement(element) {
    if (!this.overlay) return;
    
    const rect = element.getBoundingClientRect();
    const highlight = document.createElement('div');
    highlight.style.cssText = `
      position: absolute;
      left: ${rect.left}px;
      top: ${rect.top}px;
      width: ${rect.width}px;
      height: ${rect.height}px;
      border: 3px solid #00ff00;
      background: rgba(0, 255, 0, 0.1);
      animation: pulse 1s infinite;
    `;
    
    // Add pulse animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes pulse {
        0% { opacity: 1; }
        50% { opacity: 0.5; }
        100% { opacity: 1; }
      }
    `;
    document.head.appendChild(style);
    
    this.overlay.appendChild(highlight);
    
    // Remove highlight after 2 seconds
    setTimeout(() => {
      highlight.remove();
    }, 2000);
  }

  /**
   * Wait for specified time
   */
  async wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get element information
   */
  getElementInfo(element) {
    return {
      tagName: element.tagName,
      id: element.id,
      className: element.className,
      textContent: element.textContent?.substring(0, 100),
      rect: element.getBoundingClientRect()
    };
  }

  /**
   * Cleanup after task completion
   */
  cleanup() {
    if (this.overlay) {
      this.overlay.remove();
    }
  }

  /**
   * Extract page content for analysis
   */
  extractPageContent() {
    return {
      title: document.title,
      url: window.location.href,
      text: document.body.innerText || document.body.textContent || '',
      html: document.documentElement.outerHTML.substring(0, 10000), // Limit size
      meta: {
        description: document.querySelector('meta[name="description"]')?.content || '',
        keywords: document.querySelector('meta[name="keywords"]')?.content || ''
      }
    };
  }

  /**
   * Analyze page structure
   */
  analyzePageStructure() {
    return {
      headings: Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map(h => ({
        tag: h.tagName,
        text: h.textContent.trim(),
        level: parseInt(h.tagName.charAt(1))
      })),
      forms: Array.from(document.querySelectorAll('form')).length,
      inputs: Array.from(document.querySelectorAll('input, textarea, select')).length,
      links: Array.from(document.querySelectorAll('a')).length,
      images: Array.from(document.querySelectorAll('img')).length
    };
  }

  /**
   * Analyze accessibility features
   */
  analyzeAccessibility() {
    return {
      hasAltText: Array.from(document.querySelectorAll('img')).filter(img => img.alt).length,
      totalImages: Array.from(document.querySelectorAll('img')).length,
      hasHeadings: Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).length > 0,
      hasLabels: Array.from(document.querySelectorAll('label')).length,
      hasAriaLabels: Array.from(document.querySelectorAll('[aria-label]')).length,
      hasRoles: Array.from(document.querySelectorAll('[role]')).length,
      contrastIssues: 0, // Would need more complex analysis
      keyboardNavigation: Array.from(document.querySelectorAll('input, button, select, textarea')).length
    };
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Only setup Chrome extension listeners if running in extension context
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'executeTask') {
          this.executeTask(request.task, request.options)
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true; // Keep message channel open
        }
      });
    } else {
      console.log('Running in web context - Chrome extension listeners not available');
    }
  }
}

/**
 * Element Detection Helper
 */
class ElementDetector {
  detectAllElements() {
    return Array.from(document.querySelectorAll('*')).map(el => ({
      tagName: el.tagName,
      id: el.id,
      className: el.className,
      textContent: el.textContent?.substring(0, 50),
      rect: el.getBoundingClientRect()
    }));
  }

  detectInteractiveElements() {
    const interactive = [];
    const selectors = [
      'button', 'a', 'input', 'select', 'textarea',
      '[onclick]', '[role="button"]', '[tabindex]',
      'label', '[type="submit"]', '[type="button"]'
    ];
    
    selectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(el => {
        if (this.isVisible(el)) {
          interactive.push({
            selector: this.generateSelector(el),
            tagName: el.tagName,
            textContent: el.textContent?.substring(0, 50),
            rect: el.getBoundingClientRect(),
            type: el.type || 'unknown'
          });
        }
      });
    });
    
    return interactive;
  }

  isVisible(element) {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && 
           rect.top < window.innerHeight && rect.bottom > 0;
  }

  generateSelector(element) {
    if (element.id) return `#${element.id}`;
    
    let selector = element.tagName.toLowerCase();
    
    if (element.className) {
      selector += '.' + element.className.split(' ').join('.');
    }
    
    return selector;
  }
}

/**
 * Visual Analysis Helper
 */
class VisualAnalyzer {
  async analyzeScreenshot(screenshot) {
    // This would integrate with your existing visual analysis
    return {
      elements: [],
      layout: 'unknown',
      text: 'placeholder'
    };
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = OpenAIOperator;
}
