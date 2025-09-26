// Local LLM Manager with fallback to rule-based reasoning
class LocalLLMManager {
  constructor() {
    this.engine = null;
    this.isInitialized = false;
    this.modelName = "Mock-LLM-v1.0"; // Mock model for now
    this.isLoading = false;
    this.useRealLLM = false; // Set to true when WebLLM is properly integrated
  }

  async initialize() {
    if (this.isLoading) {
      return false;
    }
    
    this.isLoading = true;
    
    try {
      console.log("Initializing local LLM...");
      
      // For now, we'll use a mock LLM that simulates real behavior
      // This avoids CSP issues while maintaining the same interface
      await this.initializeMockLLM();
      
      this.isInitialized = true;
      console.log("Local LLM (Mock) initialized successfully");
      return true;
    } catch (error) {
      console.error("Failed to initialize local LLM:", error);
      return false;
    } finally {
      this.isLoading = false;
    }
  }

  async initializeMockLLM() {
    // Simulate loading time
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Initialize mock engine
    this.engine = {
      modelName: this.modelName,
      capabilities: ['reasoning', 'action_proposal', 'safety_assessment']
    };
  }

  async generateResponse(task, pageContext) {
    if (!this.isInitialized) {
      throw new Error("LLM not initialized");
    }

    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 500));

    // Mock LLM reasoning based on task analysis
    return this.generateMockResponse(task, pageContext);
  }

  generateMockResponse(task, pageContext) {
    const taskLower = task.toLowerCase();
    const elements = pageContext.keyElements || [];
    
    // Analyze task and generate appropriate response
    let action = 'click';
    let target = 'an element';
    let reasoning = 'Based on the task analysis, I recommend this action.';
    let safetyLevel = 'safe';
    let confidence = 0.8;

    // Task-specific reasoning
    if (taskLower.includes('click') || taskLower.includes('press')) {
      action = 'click';
      const clickableElements = elements.filter(el => 
        el.tagName === 'button' || el.tagName === 'a' || el.clickable
      );
      if (clickableElements.length > 0) {
        target = clickableElements[0].text || clickableElements[0].tagName;
      } else {
        target = 'the most relevant clickable element';
      }
      reasoning = `The task requires clicking. I found ${clickableElements.length} clickable elements on the page.`;
      confidence = clickableElements.length > 0 ? 0.9 : 0.6;
    } 
    else if (taskLower.includes('search') || taskLower.includes('find')) {
      action = 'search';
      const searchInputs = elements.filter(el => 
        el.tagName === 'input' && (el.type === 'search' || el.placeholder?.includes('search'))
      );
      if (searchInputs.length > 0) {
        target = 'search input field';
        reasoning = `Found a search input field. The task appears to be search-related.`;
        confidence = 0.9;
      } else {
        target = 'search functionality';
        reasoning = `Looking for search functionality on the page.`;
        confidence = 0.7;
      }
    }
    else if (taskLower.includes('fill') || taskLower.includes('type') || taskLower.includes('enter')) {
      action = 'type';
      const inputs = elements.filter(el => 
        ['input', 'textarea'].includes(el.tagName)
      );
      if (inputs.length > 0) {
        target = inputs[0].placeholder || inputs[0].type || 'input field';
        reasoning = `Found ${inputs.length} input fields. The task requires entering text.`;
        confidence = 0.8;
      } else {
        target = 'input field';
        reasoning = `The task requires text input, but no input fields were clearly identified.`;
        confidence = 0.5;
      }
    }
    else if (taskLower.includes('extract') || taskLower.includes('get') || taskLower.includes('copy')) {
      action = 'extract';
      target = 'page content';
      reasoning = `The task requires extracting information from the page.`;
      confidence = 0.7;
    }

    // Safety assessment
    if (taskLower.includes('delete') || taskLower.includes('remove')) {
      safetyLevel = 'dangerous';
      confidence = Math.min(confidence, 0.3);
      reasoning += ' WARNING: This action may be destructive.';
    } else if (taskLower.includes('submit') || taskLower.includes('send')) {
      safetyLevel = 'moderate';
      reasoning += ' This action will submit data.';
    }

    return {
      action: action,
      target: target,
      reasoning: reasoning,
      safety_level: safetyLevel,
      confidence: confidence
    };
  }

  async getAvailableModels() {
    // Return mock models for now
    return [
      "Mock-LLM-v1.0",
      "Mock-LLM-v2.0",
      "Future-Real-LLM-v1.0"
    ];
  }

  async switchModel(modelName) {
    this.modelName = modelName;
    this.isInitialized = false;
    return await this.initialize();
  }

  getStatus() {
    return {
      initialized: this.isInitialized,
      modelName: this.modelName,
      isLoading: this.isLoading,
      isMock: true
    };
  }

  // Method to enable real LLM when CSP issues are resolved
  enableRealLLM() {
    this.useRealLLM = true;
    console.log("Real LLM mode enabled - requires proper CSP configuration");
  }
}

// Export for use by other scripts
if (typeof window !== 'undefined') {
  window.LocalLLMManager = LocalLLMManager;
}
