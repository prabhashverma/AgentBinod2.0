// Ollama Local LLM Integration
class OllamaLLMManager {
  constructor() {
    this.baseUrl = 'http://localhost:11434';
    this.modelName = 'llama3.2:3b'; // Default model - matches your installed model
    this.isInitialized = false;
    this.isLoading = false;
    this.availableModels = [];
    this.conversationHistory = [];
  }

  async initialize() {
    if (this.isLoading) {
      return false;
    }
    
    this.isLoading = true;
    
    try {
      console.log("Initializing Ollama LLM...");
      
      // Check if Ollama is running
      const isRunning = await this.checkOllamaStatus();
      if (!isRunning) {
        throw new Error("Ollama is not running. Please start Ollama with 'ollama serve'");
      }
      
      // Get available models
      await this.loadAvailableModels();
      
      // Set initialized flag before testing
      this.isInitialized = true;
      
      // Test the model
      const testResponse = await this.testModel();
      if (!testResponse) {
        throw new Error("Model test failed. Please check your Ollama setup.");
      }
      
      console.log("Ollama LLM initialized successfully");
      return true;
      
    } catch (error) {
      console.error("Failed to initialize Ollama LLM:", error);
      this.isInitialized = false;
      throw error; // Don't fallback, throw the error
    } finally {
      this.isLoading = false;
    }
  }

  async checkOllamaStatus() {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      return response.ok;
    } catch (error) {
      console.log("Ollama not available:", error.message);
      return false;
    }
  }

  async loadAvailableModels() {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      const data = await response.json();
      this.availableModels = data.models || [];
      
      // Set default model if available
      if (this.availableModels.length > 0) {
        const llamaModel = this.availableModels.find(m => 
          m.name.includes('llama') || m.name.includes('mistral') || m.name.includes('gemma')
        );
        if (llamaModel) {
          this.modelName = llamaModel.name;
        } else {
          this.modelName = this.availableModels[0].name;
        }
      }
    } catch (error) {
      console.error("Failed to load models:", error);
      this.availableModels = [];
    }
  }

  async testModel() {
    try {
      // Check if we're properly initialized first
      if (!this.isInitialized) {
        console.log("LLM not initialized yet, skipping test");
        return false;
      }
      
      const testPrompt = "Hello, are you working? Please respond with just 'Yes'.";
      const response = await this.generateResponse(testPrompt, {});
      
      // Check if we got a valid response object
      if (response && typeof response === 'object') {
        console.log("Model test successful:", response);
        return true;
      } else {
        console.log("Model test failed: Invalid response:", response);
        return false;
      }
    } catch (error) {
      console.error("Model test failed:", error);
      return false;
    }
  }

  async generateResponse(task, pageContext) {
    if (!this.isInitialized) {
      throw new Error("LLM not initialized. Please ensure Ollama is running.");
    }

    try {
      // Create a comprehensive prompt for web automation
      const prompt = this.createWebAutomationPrompt(task, pageContext);
      
      // Generate response using Ollama
      const response = await this.callOllamaAPI(prompt);
      
      // Parse the response into our expected format
      return this.parseWebAutomationResponse(response, task, pageContext);
      
    } catch (error) {
      console.error("Ollama API error:", error);
      throw error;
    }
  }

  createWebAutomationPrompt(task, pageContext) {
    const elements = pageContext.keyElements || [];
    const visibleElements = pageContext.visibleElements || [];
    
    let prompt = `You are an AI assistant that helps users interact with web pages. Analyze the user's request and propose the best action.

USER REQUEST: "${task}"

PAGE CONTEXT:
- Title: ${pageContext.title || 'Unknown'}
- URL: ${pageContext.url || 'Unknown'}
- Interactive Elements Found: ${visibleElements.length}

AVAILABLE ELEMENTS:
${elements.map(el => `- ${el.type || el.tagName}: "${el.description || el.text || 'Element'}"`).join('\n')}

RESPOND IN THIS EXACT JSON FORMAT:
{
  "action": "click|type|search|extract|scroll|navigate",
  "target": "specific element or description",
  "reasoning": "detailed explanation of why this action is appropriate",
  "safety_level": "safe|moderate|dangerous",
  "confidence": 0.95,
  "suggested_text": "text to type if action is 'type'"
}

SAFETY GUIDELINES:
- safe: Viewing, clicking buttons, filling forms
- moderate: Submitting forms, navigating away
- dangerous: Deleting data, making purchases, sensitive actions

Be specific about the target element and provide clear reasoning. Confidence should be high (0.8+) if you're certain, lower if unsure.`;

    return prompt;
  }

  async callOllamaAPI(prompt) {
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.modelName,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.3,
          top_p: 0.9,
          max_tokens: 1000
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data = await response.json();
    return data.response;
  }

  parseWebAutomationResponse(response, task, pageContext) {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Validate and clean the response
        return {
          action: parsed.action || 'click',
          target: parsed.target || 'an element',
          reasoning: parsed.reasoning || 'Based on analysis of the page and task.',
          safety_level: parsed.safety_level || 'safe',
          confidence: Math.max(0, Math.min(1, parsed.confidence || 0.8)),
          suggested_text: parsed.suggested_text || ''
        };
      }
      
      // Fallback: parse text response
      return this.parseTextResponse(response, task, pageContext);
      
    } catch (error) {
      console.error("Failed to parse Ollama response:", error);
      return this.parseTextResponse(response, task, pageContext);
    }
  }

  parseTextResponse(response, task, pageContext) {
    // Basic text parsing as fallback
    const taskLower = task.toLowerCase();
    const elements = pageContext.keyElements || [];
    
    let action = 'click';
    let target = 'an element';
    let reasoning = response.substring(0, 200) + '...';
    let safetyLevel = 'safe';
    let confidence = 0.7;

    if (taskLower.includes('click') || taskLower.includes('press')) {
      action = 'click';
      const clickableElements = elements.filter(el => 
        el.tagName === 'button' || el.tagName === 'a' || el.clickable
      );
      if (clickableElements.length > 0) {
        target = clickableElements[0].text || clickableElements[0].tagName;
      }
      confidence = clickableElements.length > 0 ? 0.9 : 0.6;
    } 
    else if (taskLower.includes('search') || taskLower.includes('find')) {
      action = 'search';
      target = 'search functionality';
      confidence = 0.8;
    }
    else if (taskLower.includes('fill') || taskLower.includes('type') || taskLower.includes('enter')) {
      action = 'type';
      const inputs = elements.filter(el => 
        ['input', 'textarea'].includes(el.tagName)
      );
      if (inputs.length > 0) {
        target = inputs[0].placeholder || inputs[0].type || 'input field';
        confidence = 0.8;
      }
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
    if (this.availableModels.length === 0) {
      await this.loadAvailableModels();
    }
    return this.availableModels.map(m => m.name);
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
      isOllama: true,
      availableModels: this.availableModels.length
    };
  }

  // Helper method to install Ollama (for user reference)
  static getInstallInstructions() {
    return {
      windows: "Download from https://ollama.ai/download",
      mac: "brew install ollama",
      linux: "curl -fsSL https://ollama.ai/install.sh | sh"
    };
  }
}

// Export for use by other scripts
if (typeof window !== 'undefined') {
  window.OllamaLLMManager = OllamaLLMManager;
}
