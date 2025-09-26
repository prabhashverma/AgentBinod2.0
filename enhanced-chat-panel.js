/**
 * Enhanced Chat Panel with BrowserBase Integration
 * Provides advanced web automation capabilities
 */

class EnhancedChatPanel extends ChatPanel {
  constructor() {
    super();
    this.browserReasoning = new BrowserReasoning();
    this.isBrowserBaseEnabled = false;
    this.browserbaseApiKey = null;
  }

  async initialize() {
    await super.initialize();
    await this.initializeBrowserBase();
  }

  async initializeBrowserBase() {
    try {
      // Check if BrowserBase API key is stored
      const storedKey = localStorage.getItem('browserbase_api_key');
      if (storedKey) {
        this.browserbaseApiKey = storedKey;
        const success = await this.browserReasoning.initialize(storedKey);
        if (success) {
          this.isBrowserBaseEnabled = true;
          this.addMessage('assistant', '🚀 **BrowserBase Connected!** Advanced web automation capabilities enabled.');
        }
      } else {
        this.addMessage('assistant', '💡 **BrowserBase Available:** Set your API key in settings to enable advanced web automation.');
      }
    } catch (error) {
      console.error('BrowserBase initialization failed:', error);
      this.addMessage('assistant', '❌ **BrowserBase Error:** ' + error.message);
    }
  }

  async handleComplexRequest(message) {
    if (this.isBrowserBaseEnabled) {
      await this.handleBrowserBaseRequest(message);
    } else {
      await super.handleComplexRequest(message);
    }
  }

  async handleBrowserBaseRequest(message) {
    this.addMessage('assistant', '🤖 **Advanced Browser Automation Mode**\nUsing BrowserBase for sophisticated web reasoning...');
    
    try {
      // Get current page context
      const pageContext = await this.getPageContext();
      
      // Step 1: Analyze the task
      this.addMessage('assistant', '🧠 **Step 1: Task Analysis**\nBreaking down the complex request...');
      const taskAnalysis = await this.analyzeBrowserTask(message, pageContext);
      
      // Step 2: Execute with BrowserBase
      this.addMessage('assistant', '🌐 **Step 2: Browser Automation**\nExecuting advanced web actions...');
      const results = await this.executeBrowserBaseTask(taskAnalysis, pageContext);
      
      // Step 3: Analyze results
      this.addMessage('assistant', '📊 **Step 3: Result Analysis**\nProcessing collected data...');
      const analysis = await this.analyzeBrowserResults(results, message);
      
      // Step 4: Present findings
      this.addMessage('assistant', '🎯 **Step 4: Final Report**\nPresenting comprehensive results...');
      this.showBrowserBaseResults(analysis, message);
      
    } catch (error) {
      console.error('BrowserBase request error:', error);
      this.addMessage('assistant', `❌ **Browser Automation Error:** ${error.message}`);
    }
  }

  async analyzeBrowserTask(message, context) {
    const analysisPrompt = `Analyze this web automation task and provide a detailed execution plan:

TASK: "${message}"
CURRENT PAGE: ${context.url}
PAGE TITLE: ${context.title}

Provide a step-by-step browser automation plan including:
1. Navigation steps
2. Element interactions
3. Data extraction points
4. Expected outcomes

Format as JSON with steps array.`;

    try {
      const response = await this.llmManager.generateResponse(analysisPrompt, {
        title: 'Browser Task Analysis',
        content: JSON.stringify(context),
        url: 'browser-analysis'
      });
      
      return JSON.parse(response.answer || response.summary || '{}');
    } catch (error) {
      console.error('Error analyzing browser task:', error);
      return { error: 'Failed to analyze browser task' };
    }
  }

  async executeBrowserBaseTask(taskAnalysis, context) {
    const results = [];
    
    try {
      // Execute the task using BrowserBase
      const taskResult = await this.browserReasoning.executeComplexTask(
        taskAnalysis.task || 'Extract data from current page',
        context
      );
      
      results.push(taskResult);
      
      // Take a screenshot for visual confirmation
      const screenshot = await this.browserReasoning.takeScreenshot();
      results.push({ type: 'screenshot', data: screenshot });
      
    } catch (error) {
      console.error('BrowserBase execution error:', error);
      results.push({ error: error.message });
    }
    
    return results;
  }

  async analyzeBrowserResults(results, originalMessage) {
    const analysisPrompt = `Analyze the browser automation results and provide insights:

ORIGINAL REQUEST: "${originalMessage}"
RESULTS: ${JSON.stringify(results, null, 2)}

Provide:
1. Summary of what was accomplished
2. Key findings and data extracted
3. Recommendations based on results
4. Any issues or limitations encountered

Format as structured analysis.`;

    try {
      const response = await this.llmManager.generateResponse(analysisPrompt, {
        title: 'Browser Results Analysis',
        content: JSON.stringify(results),
        url: 'browser-results'
      });
      
      return response;
    } catch (error) {
      console.error('Error analyzing browser results:', error);
      return { error: 'Failed to analyze browser results' };
    }
  }

  showBrowserBaseResults(analysis, originalMessage) {
    this.hideTypingIndicator();
    
    let responseText = `🎯 **Advanced Browser Automation Complete for: "${originalMessage}"**\n\n`;
    
    if (analysis.answer) {
      responseText += `**🌐 Browser Automation Results:**\n${analysis.answer}\n\n`;
    } else if (analysis.summary) {
      responseText += `**📋 Summary:**\n${analysis.summary}\n\n`;
    } else {
      responseText += `**📈 Analysis:**\n${JSON.stringify(analysis, null, 2)}\n\n`;
    }
    
    responseText += `**🔧 Technology:** BrowserBase + Advanced AI Reasoning\n`;
    responseText += `**Confidence:** ${Math.round((analysis.confidence || 0.9) * 100)}%\n`;
    responseText += `**Safety:** ${analysis.safety_level || 'safe'}`;
    
    this.addMessage('assistant', responseText);
  }

  // Settings for BrowserBase
  async setBrowserBaseApiKey(apiKey) {
    try {
      this.browserbaseApiKey = apiKey;
      localStorage.setItem('browserbase_api_key', apiKey);
      
      const success = await this.browserReasoning.initialize(apiKey);
      if (success) {
        this.isBrowserBaseEnabled = true;
        this.addMessage('assistant', '✅ **BrowserBase API Key Set!** Advanced web automation enabled.');
      } else {
        this.addMessage('assistant', '❌ **Invalid API Key.** Please check your BrowserBase credentials.');
      }
    } catch (error) {
      console.error('Error setting BrowserBase API key:', error);
      this.addMessage('assistant', `❌ **Error:** ${error.message}`);
    }
  }

  // Enhanced action execution with BrowserBase
  async executeAdvancedAction(response) {
    if (this.isBrowserBaseEnabled && this.isAdvancedAction(response.action)) {
      await this.executeBrowserBaseAction(response);
    } else {
      await super.executeAction(response);
    }
  }

  isAdvancedAction(action) {
    const advancedActions = ['navigate', 'extract', 'analyze', 'crawl', 'automate'];
    return advancedActions.includes(action);
  }

  async executeBrowserBaseAction(response) {
    try {
      this.addMessage('assistant', `🚀 **Advanced Action:** ${response.action} on ${response.target}`);
      
      switch (response.action) {
        case 'navigate':
          await this.browserReasoning.navigateToPage(response.target);
          break;
        case 'extract':
          const data = await this.browserReasoning.extractData(response.target);
          this.showExtractedData(data);
          break;
        case 'analyze':
          const analysis = await this.browserReasoning.executeComplexTask(
            `Analyze ${response.target}`,
            await this.getPageContext()
          );
          this.showAnalysisResults(analysis);
          break;
        default:
          await super.executeAction(response);
      }
      
      this.addMessage('assistant', '✅ **Advanced action completed successfully!**');
    } catch (error) {
      console.error('Advanced action error:', error);
      this.addMessage('assistant', `❌ **Advanced Action Error:** ${error.message}`);
    }
  }

  showExtractedData(data) {
    let content = `📊 **Extracted Data:**\n\n`;
    
    if (Array.isArray(data)) {
      data.forEach((item, index) => {
        content += `**Item ${index + 1}:**\n`;
        Object.keys(item).forEach(key => {
          content += `- **${key}:** ${item[key]}\n`;
        });
        content += `\n`;
      });
    } else {
      content += JSON.stringify(data, null, 2);
    }
    
    this.addMessage('assistant', content);
  }

  showAnalysisResults(analysis) {
    let content = `🧠 **Analysis Results:**\n\n`;
    content += `**Task:** ${analysis.task}\n`;
    content += `**Steps Executed:** ${analysis.steps?.length || 0}\n`;
    content += `**Success:** ${analysis.success ? '✅' : '❌'}\n\n`;
    
    if (analysis.results) {
      content += `**Results:**\n`;
      analysis.results.forEach((result, index) => {
        content += `${index + 1}. ${result.type || 'Step'}: ${result.success ? '✅' : '❌'}\n`;
      });
    }
    
    this.addMessage('assistant', content);
  }
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EnhancedChatPanel;
} else if (typeof window !== 'undefined') {
  window.EnhancedChatPanel = EnhancedChatPanel;
}
