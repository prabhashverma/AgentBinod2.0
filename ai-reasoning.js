// AI Reasoning Engine for the Chrome Extension Agent
class AIReasoningEngine {
  constructor() {
    this.taskContext = null;
    this.observationHistory = [];
    this.actionHistory = [];
    this.reasoningRules = this.initializeReasoningRules();
    this.confidenceThreshold = 0.7;
    this.maxHistorySize = 50;
  }

  initializeReasoningRules() {
    return {
      // Task type detection rules
      taskTypes: {
        navigation: {
          keywords: ['go to', 'navigate', 'visit', 'open', 'click link'],
          patterns: [/go to (.+)/i, /navigate to (.+)/i, /visit (.+)/i],
          priority: 1
        },
        search: {
          keywords: ['search', 'find', 'look for', 'query', 'lookup'],
          patterns: [/search for (.+)/i, /find (.+)/i, /look for (.+)/i],
          priority: 1
        },
        form: {
          keywords: ['fill', 'enter', 'type', 'input', 'submit form'],
          patterns: [/fill (.+)/i, /enter (.+)/i, /type (.+)/i],
          priority: 1
        },
        click: {
          keywords: ['click', 'press', 'tap', 'select'],
          patterns: [/click (.+)/i, /press (.+)/i, /tap (.+)/i],
          priority: 1
        },
        extract: {
          keywords: ['get', 'extract', 'copy', 'read', 'save'],
          patterns: [/get (.+)/i, /extract (.+)/i, /copy (.+)/i],
          priority: 1
        },
        wait: {
          keywords: ['wait', 'pause', 'hold'],
          patterns: [/wait (.+)/i, /pause (.+)/i],
          priority: 1
        }
      },

      // Element matching rules
      elementMatching: {
        buttons: {
          selectors: ['button', '[role="button"]', 'input[type="submit"]', 'input[type="button"]'],
          attributes: ['onclick', 'data-action'],
          textPatterns: [/submit/i, /send/i, /continue/i, /next/i, /save/i]
        },
        inputs: {
          selectors: ['input', 'textarea', 'select'],
          attributes: ['placeholder', 'name', 'id', 'aria-label'],
          types: ['text', 'email', 'password', 'search', 'url', 'tel']
        },
        links: {
          selectors: ['a[href]'],
          attributes: ['href', 'title', 'aria-label'],
          textPatterns: [/login/i, /sign in/i, /register/i, /home/i]
        },
        forms: {
          selectors: ['form'],
          attributes: ['action', 'method', 'name'],
          indicators: ['input', 'textarea', 'select']
        }
      },

      // Safety assessment rules
      safetyRules: {
        dangerous: {
          keywords: ['delete', 'remove', 'destroy', 'clear', 'reset', 'logout', 'exit'],
          actions: ['DELETE', 'REMOVE', 'DESTROY'],
          confidence: 0.9
        },
        moderate: {
          keywords: ['submit', 'send', 'post', 'upload', 'save'],
          actions: ['SUBMIT', 'SEND', 'POST'],
          confidence: 0.7
        },
        safe: {
          keywords: ['search', 'find', 'read', 'view', 'click'],
          actions: ['CLICK', 'READ', 'SEARCH'],
          confidence: 0.5
        }
      }
    };
  }

  analyzeTask(task) {
    this.taskContext = {
      originalTask: task,
      taskType: null,
      confidence: 0,
      parameters: {},
      priority: 0
    };

    // Detect task type
    const taskType = this.detectTaskType(task);
    this.taskContext.taskType = taskType.type;
    this.taskContext.confidence = taskType.confidence;
    this.taskContext.parameters = taskType.parameters;
    this.taskContext.priority = taskType.priority;

    return this.taskContext;
  }

  detectTaskType(task) {
    const taskLower = task.toLowerCase();
    let bestMatch = { type: 'unknown', confidence: 0, parameters: {}, priority: 0 };

    Object.entries(this.reasoningRules.taskTypes).forEach(([typeName, rules]) => {
      // Check keyword matches
      const keywordMatches = rules.keywords.filter(keyword => 
        taskLower.includes(keyword.toLowerCase())
      ).length;

      // Check pattern matches
      let patternMatches = 0;
      let extractedParams = {};
      
      rules.patterns.forEach(pattern => {
        const match = task.match(pattern);
        if (match) {
          patternMatches++;
          if (match[1]) {
            extractedParams.target = match[1].trim();
          }
        }
      });

      // Calculate confidence
      const confidence = (keywordMatches * 0.3 + patternMatches * 0.7) / 
                        (rules.keywords.length * 0.3 + rules.patterns.length * 0.7);

      if (confidence > bestMatch.confidence) {
        bestMatch = {
          type: typeName,
          confidence: Math.min(confidence, 1),
          parameters: extractedParams,
          priority: rules.priority
        };
      }
    });

    return bestMatch;
  }

  analyzeObservation(observation) {
    this.observationHistory.push({
      timestamp: Date.now(),
      data: observation
    });

    // Keep only recent observations
    if (this.observationHistory.length > this.maxHistorySize) {
      this.observationHistory.shift();
    }

    return this.extractRelevantElements(observation);
  }

  extractRelevantElements(observation) {
    const relevantElements = [];
    
    if (!this.taskContext) {
      return relevantElements;
    }

    const taskType = this.taskContext.taskType;
    const elements = observation.visibleElements || [];

    switch (taskType) {
      case 'search':
        relevantElements.push(...this.findSearchElements(elements));
        break;
      case 'form':
        relevantElements.push(...this.findFormElements(elements));
        break;
      case 'click':
        relevantElements.push(...this.findClickableElements(elements));
        break;
      case 'navigation':
        relevantElements.push(...this.findNavigationElements(elements));
        break;
      case 'extract':
        relevantElements.push(...this.findExtractableElements(elements));
        break;
      default:
        relevantElements.push(...this.findGeneralInteractiveElements(elements));
    }

    return this.rankElements(relevantElements);
  }

  findSearchElements(elements) {
    const searchElements = [];
    
    elements.forEach(el => {
      let relevance = 0;
      
      // Check if it's a search input
      if (el.tagName === 'input' && el.type === 'search') {
        relevance += 0.9;
      } else if (el.tagName === 'input' && el.placeholder && 
                 el.placeholder.toLowerCase().includes('search')) {
        relevance += 0.8;
      } else if (el.tagName === 'input' && el.name && 
                 el.name.toLowerCase().includes('search')) {
        relevance += 0.7;
      }

      // Check for search buttons
      if (el.tagName === 'button' && el.text && 
          el.text.toLowerCase().includes('search')) {
        relevance += 0.6;
      }

      if (relevance > 0) {
        searchElements.push({ ...el, relevance, category: 'search' });
      }
    });

    return searchElements;
  }

  findFormElements(elements) {
    const formElements = [];
    
    elements.forEach(el => {
      let relevance = 0;
      
      // Check if it's a form input
      if (['input', 'textarea', 'select'].includes(el.tagName)) {
        relevance += 0.8;
        
        // Boost relevance for specific types
        if (el.type === 'email') relevance += 0.2;
        if (el.type === 'password') relevance += 0.2;
        if (el.type === 'text') relevance += 0.1;
        
        // Check for important fields
        if (el.placeholder) {
          const placeholder = el.placeholder.toLowerCase();
          if (placeholder.includes('email') || placeholder.includes('password')) {
            relevance += 0.3;
          }
        }
      }

      // Check for submit buttons
      if (el.tagName === 'button' && el.type === 'submit') {
        relevance += 0.7;
      }

      if (relevance > 0) {
        formElements.push({ ...el, relevance, category: 'form' });
      }
    });

    return formElements;
  }

  findClickableElements(elements) {
    const clickableElements = [];
    
    elements.forEach(el => {
      let relevance = 0;
      
      if (el.clickable) {
        relevance += 0.5;
        
        // Boost relevance based on text content
        if (el.text) {
          const text = el.text.toLowerCase();
          if (this.taskContext.parameters.target && 
              text.includes(this.taskContext.parameters.target.toLowerCase())) {
            relevance += 0.4;
          }
        }
        
        // Boost relevance for buttons
        if (el.tagName === 'button') {
          relevance += 0.3;
        }
        
        // Boost relevance for links
        if (el.tagName === 'a') {
          relevance += 0.2;
        }
      }

      if (relevance > 0) {
        clickableElements.push({ ...el, relevance, category: 'clickable' });
      }
    });

    return clickableElements;
  }

  findNavigationElements(elements) {
    const navElements = [];
    
    elements.forEach(el => {
      let relevance = 0;
      
      if (el.tagName === 'a' && el.href) {
        relevance += 0.6;
        
        // Check if link text matches target
        if (this.taskContext.parameters.target && el.text) {
          const text = el.text.toLowerCase();
          const target = this.taskContext.parameters.target.toLowerCase();
          if (text.includes(target) || target.includes(text)) {
            relevance += 0.4;
          }
        }
        
        // Boost relevance for navigation links
        const text = el.text.toLowerCase();
        if (text.includes('home') || text.includes('menu') || text.includes('nav')) {
          relevance += 0.2;
        }
      }

      if (relevance > 0) {
        navElements.push({ ...el, relevance, category: 'navigation' });
      }
    });

    return navElements;
  }

  findExtractableElements(elements) {
    const extractableElements = [];
    
    elements.forEach(el => {
      let relevance = 0;
      
      // Text content elements
      if (['p', 'span', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(el.tagName)) {
        if (el.text && el.text.trim().length > 10) {
          relevance += 0.6;
        }
      }
      
      // Input elements with values
      if (el.tagName === 'input' && el.value) {
        relevance += 0.8;
      }
      
      // Links with text
      if (el.tagName === 'a' && el.text) {
        relevance += 0.7;
      }

      if (relevance > 0) {
        extractableElements.push({ ...el, relevance, category: 'extractable' });
      }
    });

    return extractableElements;
  }

  findGeneralInteractiveElements(elements) {
    const interactiveElements = [];
    
    elements.forEach(el => {
      let relevance = 0;
      
      if (el.clickable || el.selectable) {
        relevance += 0.5;
        
        // Boost relevance for visible, prominent elements
        if (el.rect.width > 50 && el.rect.height > 20) {
          relevance += 0.2;
        }
        
        // Boost relevance for elements with text
        if (el.text && el.text.trim().length > 0) {
          relevance += 0.3;
        }
      }

      if (relevance > 0) {
        interactiveElements.push({ ...el, relevance, category: 'interactive' });
      }
    });

    return interactiveElements;
  }

  rankElements(elements) {
    return elements
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, 10); // Return top 10 most relevant elements
  }

  generateActionProposal(relevantElements) {
    if (!this.taskContext || relevantElements.length === 0) {
      return null;
    }

    const bestElement = relevantElements[0];
    const action = this.createAction(bestElement);
    
    // Assess safety
    action.safetyLevel = this.assessSafety(action);
    action.confidence = this.calculateConfidence(action, bestElement);
    
    return action;
  }

  createAction(element) {
    const taskType = this.taskContext.taskType;
    
    switch (taskType) {
      case 'search':
        return {
          type: 'search',
          target: element,
          description: `Search using "${element.placeholder || 'search field'}"`,
          parameters: {
            query: this.taskContext.parameters.target || 'test query'
          }
        };
        
      case 'form':
        return {
          type: 'fill',
          target: element,
          description: `Fill ${element.placeholder || element.type || 'field'}`,
          parameters: {
            value: this.generateFormValue(element)
          }
        };
        
      case 'click':
        return {
          type: 'click',
          target: element,
          description: `Click on "${element.text || element.placeholder || 'element'}"`,
          parameters: {}
        };
        
      case 'navigation':
        return {
          type: 'click',
          target: element,
          description: `Navigate to "${element.text || element.href}"`,
          parameters: {}
        };
        
      case 'extract':
        return {
          type: 'extract',
          target: element,
          description: `Extract text from "${element.text?.substring(0, 50) || 'element'}"`,
          parameters: {}
        };
        
      default:
        return {
          type: 'click',
          target: element,
          description: `Interact with "${element.text || element.tagName}"`,
          parameters: {}
        };
    }
  }

  generateFormValue(element) {
    // Generate appropriate values based on field type
    const type = element.type || '';
    const placeholder = element.placeholder || '';
    const name = element.name || '';
    
    if (type === 'email' || placeholder.includes('email')) {
      return 'test@example.com';
    } else if (type === 'password' || placeholder.includes('password')) {
      return 'testpassword123';
    } else if (type === 'tel' || placeholder.includes('phone')) {
      return '555-123-4567';
    } else if (type === 'url' || placeholder.includes('url')) {
      return 'https://example.com';
    } else if (type === 'number') {
      return '123';
    } else if (placeholder.includes('name')) {
      return 'Test User';
    } else {
      return 'Test Input';
    }
  }

  assessSafety(action) {
    const actionType = action.type.toUpperCase();
    const description = action.description.toLowerCase();
    
    // Check against safety rules
    for (const [level, rules] of Object.entries(this.reasoningRules.safetyRules)) {
      const keywordMatch = rules.keywords.some(keyword => description.includes(keyword));
      const actionMatch = rules.actions.includes(actionType);
      
      if (keywordMatch || actionMatch) {
        return level;
      }
    }
    
    return 'safe';
  }

  calculateConfidence(action, element) {
    let confidence = 0;
    
    // Base confidence from task analysis
    confidence += this.taskContext.confidence * 0.4;
    
    // Element relevance
    confidence += element.relevance * 0.3;
    
    // Element visibility and interactivity
    if (element.visible) confidence += 0.1;
    if (element.clickable || element.selectable) confidence += 0.1;
    
    // Element size (larger elements are usually more important)
    const area = element.rect.width * element.rect.height;
    if (area > 1000) confidence += 0.1;
    
    return Math.min(confidence, 1);
  }

  generateReasoning(action) {
    const reasoning = {
      analysis: '',
      nextSteps: '',
      confidence: action.confidence,
      shouldAct: action.confidence >= this.confidenceThreshold,
      reasoning: []
    };

    // Generate analysis based on task type
    switch (this.taskContext.taskType) {
      case 'search':
        reasoning.analysis = `Found search input field${action.target.placeholder ? ` with placeholder "${action.target.placeholder}"` : ''}. The element is ${action.target.visible ? 'visible' : 'not visible'} and ${action.target.clickable ? 'interactive' : 'not interactive'}.`;
        reasoning.nextSteps = 'Enter search query and submit the search.';
        break;
        
      case 'form':
        reasoning.analysis = `Identified form field for ${action.target.placeholder || action.target.type || 'input'}. Field appears to be ${action.target.visible ? 'accessible' : 'not accessible'}.`;
        reasoning.nextSteps = 'Fill the field with appropriate data and submit if needed.';
        break;
        
      case 'click':
        reasoning.analysis = `Found clickable element${action.target.text ? ` with text "${action.target.text.substring(0, 30)}..."` : ''}. Element is positioned at coordinates (${Math.round(action.target.rect.left)}, ${Math.round(action.target.rect.top)}).`;
        reasoning.nextSteps = 'Click the element to perform the desired action.';
        break;
        
      default:
        reasoning.analysis = `Identified interactive element of type ${action.target.tagName}. Element has relevance score of ${Math.round(action.target.relevance * 100)}%.`;
        reasoning.nextSteps = 'Execute the proposed action.';
    }

    // Add reasoning steps
    reasoning.reasoning = [
      `Task type: ${this.taskContext.taskType} (confidence: ${Math.round(this.taskContext.confidence * 100)}%)`,
      `Target element: ${action.target.tagName} with relevance ${Math.round(action.target.relevance * 100)}%`,
      `Safety level: ${action.safetyLevel}`,
      `Overall confidence: ${Math.round(action.confidence * 100)}%`
    ];

    return reasoning;
  }

  recordActionResult(action, result) {
    this.actionHistory.push({
      timestamp: Date.now(),
      action: action,
      result: result,
      success: result.success
    });

    // Keep only recent actions
    if (this.actionHistory.length > this.maxHistorySize) {
      this.actionHistory.shift();
    }

    // Learn from results to improve future actions
    this.learnFromResult(action, result);
  }

  learnFromResult(action, result) {
    // Simple learning mechanism - adjust confidence based on success
    if (result.success) {
      // Increase confidence for similar future actions
      this.confidenceThreshold = Math.max(0.5, this.confidenceThreshold - 0.05);
    } else {
      // Decrease confidence for similar future actions
      this.confidenceThreshold = Math.min(0.9, this.confidenceThreshold + 0.1);
    }
  }

  getReasoningSummary() {
    return {
      taskContext: this.taskContext,
      recentObservations: this.observationHistory.length,
      recentActions: this.actionHistory.length,
      successRate: this.calculateSuccessRate(),
      confidenceThreshold: this.confidenceThreshold
    };
  }

  calculateSuccessRate() {
    if (this.actionHistory.length === 0) return 1;
    
    const successfulActions = this.actionHistory.filter(action => action.success).length;
    return successfulActions / this.actionHistory.length;
  }

  reset() {
    this.taskContext = null;
    this.observationHistory = [];
    this.actionHistory = [];
    this.confidenceThreshold = 0.7;
  }
}

// Export for use by content script
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AIReasoningEngine;
} else {
  window.AIReasoningEngine = AIReasoningEngine;
}
