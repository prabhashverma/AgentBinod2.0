/**
 * Browser Reasoning Module
 * Integrates BrowserBase for advanced web automation
 */

class BrowserReasoning {
  constructor() {
    this.browserbaseApiKey = null;
    this.sessionId = null;
    this.isInitialized = false;
  }

  async initialize(apiKey = 'bb_live_Ik3SPoNO1HA3FVFkVipri0-FsZE', projectId = null) {
    try {
      this.browserbaseApiKey = apiKey;
      
      // Initialize BrowserBase session
      const response = await fetch('https://api.browserbase.com/v1/sessions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          projectId: projectId || 'fc26d8f6-0312-4090-94a0-27c8c2280ebd', // Use provided projectId or default
          name: 'AI Agent Session'
        })
      });

      if (response.ok) {
        const session = await response.json();
        this.sessionId = session.id;
        this.isInitialized = true;
        console.log('BrowserBase session initialized:', this.sessionId);
        return true;
      } else {
        throw new Error('Failed to initialize BrowserBase session');
      }
    } catch (error) {
      console.error('BrowserBase initialization error:', error);
      return false;
    }
  }

  async navigateToPage(url) {
    if (!this.isInitialized) {
      throw new Error('BrowserBase not initialized');
    }

    try {
      const response = await fetch(`https://api.browserbase.com/v1/sessions/${this.sessionId}/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.browserbaseApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'navigate',
          url: url
        })
      });

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Navigation error:', error);
      throw error;
    }
  }

  async clickElement(selector) {
    if (!this.isInitialized) {
      throw new Error('BrowserBase not initialized');
    }

    try {
      const response = await fetch(`https://api.browserbase.com/v1/sessions/${this.sessionId}/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.browserbaseApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'click',
          selector: selector
        })
      });

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Click error:', error);
      throw error;
    }
  }

  async typeText(selector, text) {
    if (!this.isInitialized) {
      throw new Error('BrowserBase not initialized');
    }

    try {
      const response = await fetch(`https://api.browserbase.com/v1/sessions/${this.sessionId}/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.browserbaseApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'type',
          selector: selector,
          text: text
        })
      });

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Type error:', error);
      throw error;
    }
  }

  async extractData(selectors) {
    if (!this.isInitialized) {
      throw new Error('BrowserBase not initialized');
    }

    try {
      const response = await fetch(`https://api.browserbase.com/v1/sessions/${this.sessionId}/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.browserbaseApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'extract',
          selectors: selectors
        })
      });

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Extraction error:', error);
      throw error;
    }
  }

  async takeScreenshot() {
    if (!this.isInitialized) {
      throw new Error('BrowserBase not initialized');
    }

    try {
      const response = await fetch(`https://api.browserbase.com/v1/sessions/${this.sessionId}/screenshot`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.browserbaseApiKey}`
        }
      });

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Screenshot error:', error);
      throw error;
    }
  }

  async executeComplexTask(task, context) {
    if (!this.isInitialized) {
      throw new Error('BrowserBase not initialized');
    }

    try {
      // Use AI to break down the complex task
      const taskBreakdown = await this.breakDownTask(task, context);
      
      const results = [];
      for (const step of taskBreakdown.steps) {
        const result = await this.executeStep(step);
        results.push(result);
        
        // Wait between steps for page to load
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
      return {
        task: task,
        steps: taskBreakdown.steps,
        results: results,
        success: results.every(r => r.success)
      };
    } catch (error) {
      console.error('Complex task execution error:', error);
      throw error;
    }
  }

  async breakDownTask(task, context) {
    // This would integrate with your LLM to break down complex tasks
    const prompt = `Break down this web automation task into steps:

TASK: "${task}"
CONTEXT: ${JSON.stringify(context, null, 2)}

Provide a step-by-step breakdown with specific actions.`;

    // For now, return a basic breakdown
    return {
      steps: [
        { type: 'navigate', url: context.url },
        { type: 'wait', duration: 2000 },
        { type: 'extract', selectors: ['body'] }
      ]
    };
  }

  async executeStep(step) {
    switch (step.type) {
      case 'navigate':
        return await this.navigateToPage(step.url);
      case 'click':
        return await this.clickElement(step.selector);
      case 'type':
        return await this.typeText(step.selector, step.text);
      case 'extract':
        return await this.extractData(step.selectors);
      case 'wait':
        await new Promise(resolve => setTimeout(resolve, step.duration));
        return { success: true, type: 'wait' };
      default:
        throw new Error(`Unknown step type: ${step.type}`);
    }
  }

  async closeSession() {
    if (this.sessionId) {
      try {
        await fetch(`https://api.browserbase.com/v1/sessions/${this.sessionId}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${this.browserbaseApiKey}`
          }
        });
        this.sessionId = null;
        this.isInitialized = false;
      } catch (error) {
        console.error('Error closing session:', error);
      }
    }
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BrowserReasoning;
} else if (typeof window !== 'undefined') {
  window.BrowserReasoning = BrowserReasoning;
}
