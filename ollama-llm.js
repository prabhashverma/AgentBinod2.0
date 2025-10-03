// Ollama Local LLM Integration
class OllamaLLMManager {
  constructor() {
    this.baseUrl = 'http://localhost:11434';
    this.proxyUrl = 'http://localhost:3000'; // CORS proxy fallback
    this.modelName = 'llama3.2:3b'; // Using Llama3.2 3B model (faster)
    this.isInitialized = false;
    this.isLoading = false;
    this.availableModels = [];
    this.conversationHistory = [];
    this.useProxy = false; // Will be set to true if direct connection fails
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
    // Skip direct connection test since it will fail due to CORS from file://
    // Go directly to proxy connection
    try {
      console.log("Testing proxy connection to Ollama...");
      const response = await fetch(`${this.proxyUrl}/api/tags`, {
        method: 'GET',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      console.log(`Proxy response status: ${response.status}`);
      
      if (response.ok) {
        this.useProxy = true;
        console.log("✅ Ollama is running and accessible via proxy");
        return true;
      } else {
        console.log(`❌ Proxy returned ${response.status}: ${response.statusText}`);
        return false;
      }
    } catch (error) {
      console.log(`❌ Proxy connection failed: ${error.message}`);
      return false;
    }
  }

  async loadAvailableModels() {
    try {
      const url = this.useProxy ? this.proxyUrl : this.baseUrl;
      const response = await fetch(`${url}/api/tags`);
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

        async sendMessage(message) {
    if (!this.isInitialized) {
      throw new Error("LLM not initialized. Please ensure Ollama is running.");
    }
    
    try {
      const response = await this.callOllamaAPI(message);
      return response.response || response.message || response;
    } catch (error) {
      console.error("Ollama API error:", error);
      throw error;
    }
  }

  async generateResponse(task, pageContext) {
          if (!this.isInitialized) {
            throw new Error("LLM not initialized. Please ensure Ollama is running.");
          }
      
          try {
            // Check if we have screenshot data for vision analysis
            const hasScreenshot = pageContext.screenshot && pageContext.screenshot.success;
            
            if (hasScreenshot) {
              console.log("Using vision model for screenshot analysis");
              return await this.generateVisionResponse(task, pageContext);
            } else {
              console.log("Using text-only model");
              return await this.generateTextResponse(task, pageContext);
            }
            
          } catch (error) {
            console.error("Ollama API error:", error);
            throw error;
          }
        }

  async generateTextResponse(task, pageContext) {
    // Create a comprehensive prompt for web automation
    const prompt = this.createWebAutomationPrompt(task, pageContext);
    
    // Generate response using Ollama
    const response = await this.callOllamaAPI(prompt);
    
    // Parse the response into our expected format
    return this.parseWebAutomationResponse(response, task, pageContext);
  }

  async generateVisionResponse(task, pageContext) {
    try {
      // Use vision model for image analysis
      const prompt = this.createVisionPrompt(task, pageContext);
      const response = await this.callVisionAPI(prompt, pageContext.screenshot.dataURL);
      
      return this.parseWebAutomationResponse(response, task, pageContext);
    } catch (error) {
      console.warn("Vision model failed, falling back to text-only:", error);
      return await this.generateTextResponse(task, pageContext);
    }
  }

  createWebAutomationPrompt(task, pageContext) {
    const elements = pageContext.keyElements || [];
    const visibleElements = pageContext.visibleElements || [];
    const pageContent = pageContext.content || '';
    const fullText = pageContext.fullText || '';
    
    // Determine if this is a content question or an action request
    const isContentQuestion = this.isContentQuestion(task);
    console.log('Task analysis:', { task, isContentQuestion });
    
    let prompt = `You are a helpful AI assistant that can read and interact with web pages. Be conversational, friendly, and provide detailed, useful responses.

IMPORTANT: You can ONLY use information that is explicitly visible on the webpage. You cannot make up, infer, or assume any information not directly stated on the page. If information is not clearly visible, say "This information is not visible on the page."

RESPONSE STYLE: Be natural and conversational. Provide detailed, helpful answers that directly address what the user is asking. Use bullet points, examples, and clear explanations.

USER REQUEST: "${task}"

PAGE CONTEXT:
- Title: ${pageContext.title || 'Unknown'}
- URL: ${pageContext.url || 'Unknown'}
- Page Type: ${pageContext.pageType || 'general'}
- Language: ${pageContext.language || 'en'}
- Word Count: ${pageContext.wordCount || 0}
- Reading Time: ${pageContext.readingTime || 0} minutes
- Total DOM Elements: ${pageContext.domStructure?.totalElements || 0}
- Viewport: ${pageContext.viewport?.width || 0}x${pageContext.viewport?.height || 0}

AVAILABLE INTERACTIVE ELEMENTS:
${elements.map(el => `- ${el.type || el.tagName}: "${el.description || el.text || 'Element'}"`).join('\n')}

PAGE STRUCTURE:
${pageContext.headings ? pageContext.headings.map(h => `- H${h.level}: ${h.text}`).join('\n') : 'No headings found'}

FORMS ON PAGE:
${pageContext.forms ? pageContext.forms.map(f => `- Form: ${f.inputs.length} fields, Submit: "${f.submitButton}"`).join('\n') : 'No forms found'}

TABLES ON PAGE:
${pageContext.tables ? pageContext.tables.map(t => `- Table: ${t.headers.join(', ')}`).join('\n') : 'No tables found'}

MAIN CONTENT:
${pageContent ? pageContent.substring(0, 1500) + (pageContent.length > 1500 ? '...' : '') : 'No main content available'}

FULL PAGE TEXT (for comprehensive analysis):
${fullText ? fullText.substring(0, 4000) + (fullText.length > 4000 ? '...' : '') : 'No full text available'}

ALL VISIBLE TEXT (organized by importance):
${pageContext.allVisibleText ? pageContext.allVisibleText.substring(0, 2000) + (pageContext.allVisibleText.length > 2000 ? '...' : '') : 'No visible text available'}

DOM STRUCTURE ANALYSIS:
- Total Elements: ${pageContext.domStructure?.totalElements || 0}
- Element Types: ${pageContext.domStructure?.elementTypes ? Object.keys(pageContext.domStructure.elementTypes).slice(0, 10).join(', ') : 'Unknown'}
- CSS Classes Found: ${pageContext.cssClasses ? pageContext.cssClasses.slice(0, 10).join(', ') : 'None'}
- Data Attributes: ${pageContext.dataAttributes ? pageContext.dataAttributes.slice(0, 5).join(', ') : 'None'}

${isContentQuestion ? 
`THIS IS AN INFORMATION REQUEST - PROVIDE A HELPFUL ANSWER:
The user is asking for information about the page content. DO NOT propose any actions. Just provide a helpful answer.

CRITICAL: This is NOT an action request. The user wants INFORMATION, not actions.

RESPONSE GUIDELINES:
- Be conversational and friendly
- Provide detailed, useful information
- Use bullet points and examples when helpful
- Explain things clearly and thoroughly
- Only use information that is explicitly visible on the page
- If information is not clearly visible, say "This information is not visible on the page"
- DO NOT suggest clicking, typing, or any other actions

RESPOND IN THIS JSON FORMAT:
{
  "action": "answer",
  "target": "page content",
  "reasoning": "User asked about [topic], I found [specific information] on the page",
  "safety_level": "safe",
  "confidence": 0.95,
  "answer": "Your natural, conversational answer that directly addresses the user's question with helpful details and examples"
}` : 
`THIS IS AN ACTION REQUEST - PROPOSE AN ACTION:
The user wants to perform an action on the page. Analyze the request and propose the appropriate action.

AVAILABLE ACTIONS:
- click: Click on buttons, links, or elements
- type: Type text into input fields
- scroll: Scroll up, down, or to specific positions
- extract: Extract data from the page (reviews, products, jobs, news, etc.)
- navigate: Go to different pages or sections
- summarize: Provide a summary of page content
- analyze: Analyze page content in detail
- explain: Explain specific content or concepts
- find: Find specific information or elements

RESPOND IN THIS JSON FORMAT:
{
  "action": "click|type|scroll|extract|navigate|summarize|analyze|explain|find",
  "target": "specific element, data type, or description",
  "reasoning": "detailed explanation of why this action is appropriate",
  "safety_level": "safe|moderate|dangerous",
  "confidence": 0.95,
  "suggested_text": "text to type if action is 'type'",
  "summary": "brief summary of page content (if action is 'summarize')",
  "content_analysis": "detailed analysis of page content (if action is 'analyze')",
  "explanation": "detailed explanation (if action is 'explain')",
  "found_items": "list of found items (if action is 'find')"
}`}

SAFETY GUIDELINES:
- safe: Viewing, clicking buttons, filling forms, summarizing content
- moderate: Submitting forms, navigating away
- dangerous: Deleting data, making purchases, sensitive actions

CONTENT QUESTION EXAMPLES:
- "What is this page about?" → Direct answer about page content
- "What is the URL of this page?" → Direct answer: "The URL is [URL]"
- "What are the main topics?" → Direct answer listing topics from content
- "How much does it cost?" → Direct answer from page content
- "What features are mentioned?" → Direct answer listing features

ACTION REQUEST EXAMPLES:
- "Click the login button" → Action: click, Target: login button
- "Fill out the form" → Action: type, Target: form fields
- "Search for products" → Action: search, Target: search functionality

CRITICAL RESPONSE GUIDELINES:
- ONLY use information that is explicitly visible on the page
- NEVER make up, infer, or assume information not directly stated
- If information is not clearly visible on the page, say "This information is not visible on the page"
- Quote directly from the page content when possible
- Be conservative - if you're not 100% certain, say so
- For content questions: Always use action "answer" and provide direct answers
- For action requests: Use appropriate action type and target
- ALWAYS populate the "answer" field for content questions

Be specific about the target element and provide clear reasoning. Confidence should be high (0.8+) if you're certain, lower if unsure.`;

    return prompt;
  }

  isContentQuestion(task) {
    const taskLower = task.toLowerCase();
    
    // Clear action requests - these should NOT be content questions
    const clearActionWords = [
      'click', 'click on', 'click the', 'type', 'type in', 'fill', 'fill out',
      'submit', 'submit form', 'navigate', 'navigate to', 'go to', 'go to the',
      'scroll', 'scroll down', 'scroll up', 'press', 'press the', 'enter',
      'select', 'choose', 'open', 'close', 'close the'
    ];
    
    // Check for clear action words first
    const hasClearActionWords = clearActionWords.some(word => taskLower.includes(word));
    if (hasClearActionWords) {
      return false; // This is definitely an action request
    }
    
    // Information request words - these should be content questions
    const infoWords = [
      'what', 'where', 'when', 'why', 'how', 'who', 'which',
      'is', 'are', 'was', 'were', 'tell', 'explain', 'describe', 
      'summarize', 'analyze', 'show me', 'find me', 'get me'
    ];
    
    // Check for information request words
    const hasInfoWords = infoWords.some(word => 
      taskLower.startsWith(word + ' ') || taskLower.includes(' ' + word + ' ')
    );
    
    // Check for question marks
    const hasQuestionMark = task.includes('?');
    
    // If it has info words or question marks, it's a content question
    if (hasInfoWords || hasQuestionMark) {
      return true;
    }
    
    // For ambiguous cases, default to content question (information request)
    // This handles cases like "summarize this page" which should be information, not action
    return true;
  }

  async callOllamaAPI(prompt) {
    const url = this.useProxy ? this.proxyUrl : this.baseUrl;
    const response = await fetch(`${url}/api/generate`, {
      method: 'POST',
      mode: 'cors',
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
          suggested_text: parsed.suggested_text || '',
          summary: parsed.summary || '',
          content_analysis: parsed.content_analysis || '',
          answer: parsed.answer || '',
          explanation: parsed.explanation || '',
          found_items: parsed.found_items || ''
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

  // Vision-specific methods
  createVisionPrompt(task, pageContext) {
    const elements = pageContext.keyElements || [];
    const pageContent = pageContext.content || '';
    
    return `You are a helpful AI assistant that can analyze web page screenshots and provide detailed information about what you see.

USER REQUEST: "${task}"

PAGE CONTEXT:
- Title: ${pageContext.title || 'Unknown'}
- URL: ${pageContext.url || 'Unknown'}
- Page Type: ${pageContext.pageType || 'general'}

AVAILABLE INTERACTIVE ELEMENTS:
${elements.map(el => `- ${el.type || el.tagName}: "${el.description || el.text || 'Element'}"`).join('\n')}

PAGE CONTENT (for reference):
${pageContent ? pageContent.substring(0, 1000) + (pageContent.length > 1000 ? '...' : '') : 'No content available'}

INSTRUCTIONS:
1. Analyze the screenshot carefully and describe what you see
2. Identify any text, buttons, forms, images, or interactive elements
3. Answer the user's question based on what's visible in the image
4. If you can see specific elements, describe their location and appearance
5. Be specific about colors, layout, and visual elements you observe

RESPOND IN THIS JSON FORMAT:
{
  "action": "answer|click|type|scroll|extract|navigate|summarize|analyze|explain|find",
  "target": "specific element or description of what you see",
  "reasoning": "detailed explanation of what you observe in the image and why this action is appropriate",
  "safety_level": "safe|moderate|dangerous",
  "confidence": 0.95,
  "visual_description": "detailed description of what you see in the screenshot",
  "answer": "your response to the user's question based on the visual analysis",
  "suggested_text": "text to type if action is 'type'",
  "summary": "brief summary of what you see (if action is 'summarize')",
  "content_analysis": "detailed analysis of the visual content (if action is 'analyze')",
  "explanation": "detailed explanation (if action is 'explain')",
  "found_items": "list of visual elements you can identify (if action is 'find')"
}

Be specific about what you can actually see in the image. If something is not clearly visible, say so.`;
  }

  async callVisionAPI(prompt, imageDataURL) {
    // Convert data URL to base64
    const base64Data = imageDataURL.split(',')[1];
    
    const url = this.useProxy ? this.proxyUrl : this.baseUrl;
    const response = await fetch(`${url}/api/generate`, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.modelName, // Should be a vision model like llava, bakllava, etc.
        prompt: prompt,
        images: [base64Data],
        stream: false,
        options: {
          temperature: 0.3,
          top_p: 0.9,
          max_tokens: 2000
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama Vision API error: ${response.status}`);
    }

    const data = await response.json();
    return data.response;
  }

  // Check if current model supports vision
  isVisionModel() {
    const visionModels = ['llava', 'bakllava', 'moondream', 'llava-llama3', 'llava-v1.6'];
    return visionModels.some(model => this.modelName.toLowerCase().includes(model));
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
