/**
 * BrowserBase Integration Test Suite
 * Automated tests for BrowserBase functionality
 */

class BrowserBaseTestSuite {
  constructor() {
    this.apiKey = null;
    this.projectId = null;
    this.sessionId = null;
    this.baseUrl = 'https://api.browserbase.com/v1';
    this.testResults = [];
  }

  async runAllTests() {
    console.log('🚀 Starting BrowserBase Test Suite...');
    
    try {
      // Test 1: Connection Test
      await this.testConnection();
      
      // Test 2: Session Management
      await this.testSessionManagement();
      
      // Test 3: Navigation
      await this.testNavigation();
      
      // Test 4: Element Interaction
      await this.testElementInteraction();
      
      // Test 5: Data Extraction
      await this.testDataExtraction();
      
      // Test 6: Screenshot
      await this.testScreenshot();
      
      // Test 7: Complex Task
      await this.testComplexTask();
      
      // Test 8: Error Handling
      await this.testErrorHandling();
      
      // Generate Report
      this.generateReport();
      
    } catch (error) {
      console.error('❌ Test suite failed:', error);
    }
  }

  async testConnection() {
    console.log('🔗 Testing connection...');
    
    try {
      if (!this.apiKey) {
        throw new Error('API Key not configured');
      }

      const response = await fetch(`${this.baseUrl}/projects`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        this.addTestResult('Connection', 'PASS', `Connected successfully. Found ${data.length} projects.`);
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      this.addTestResult('Connection', 'FAIL', error.message);
    }
  }

  async testSessionManagement() {
    console.log('📱 Testing session management...');
    
    try {
      // Create session
      const createResponse = await fetch(`${this.baseUrl}/sessions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          projectId: this.projectId,
          name: 'Test Session'
        })
      });

      if (!createResponse.ok) {
        throw new Error(`Session creation failed: ${createResponse.status}`);
      }

      const sessionData = await createResponse.json();
      this.sessionId = sessionData.id;
      this.addTestResult('Session Creation', 'PASS', `Session created: ${this.sessionId}`);

      // Test session info
      const infoResponse = await fetch(`${this.baseUrl}/sessions/${this.sessionId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });

      if (infoResponse.ok) {
        this.addTestResult('Session Info', 'PASS', 'Session info retrieved successfully');
      } else {
        throw new Error('Failed to get session info');
      }

    } catch (error) {
      this.addTestResult('Session Management', 'FAIL', error.message);
    }
  }

  async testNavigation() {
    console.log('🌐 Testing navigation...');
    
    try {
      if (!this.sessionId) {
        throw new Error('No active session');
      }

      const testUrls = [
        'https://example.com',
        'https://httpbin.org/get',
        'https://jsonplaceholder.typicode.com/posts/1'
      ];

      for (const url of testUrls) {
        const response = await fetch(`${this.baseUrl}/sessions/${this.sessionId}/actions`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            type: 'navigate',
            url: url
          })
        });

        if (!response.ok) {
          throw new Error(`Navigation to ${url} failed: ${response.status}`);
        }
      }

      this.addTestResult('Navigation', 'PASS', `Successfully navigated to ${testUrls.length} URLs`);
    } catch (error) {
      this.addTestResult('Navigation', 'FAIL', error.message);
    }
  }

  async testElementInteraction() {
    console.log('🖱️ Testing element interaction...');
    
    try {
      if (!this.sessionId) {
        throw new Error('No active session');
      }

      // Navigate to a test page first
      await fetch(`${this.baseUrl}/sessions/${this.sessionId}/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'navigate',
          url: 'https://example.com'
        })
      });

      // Test click action
      const clickResponse = await fetch(`${this.baseUrl}/sessions/${this.sessionId}/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'click',
          selector: 'body'
        })
      });

      if (!clickResponse.ok) {
        throw new Error(`Click action failed: ${clickResponse.status}`);
      }

      this.addTestResult('Element Interaction', 'PASS', 'Click action executed successfully');
    } catch (error) {
      this.addTestResult('Element Interaction', 'FAIL', error.message);
    }
  }

  async testDataExtraction() {
    console.log('📊 Testing data extraction...');
    
    try {
      if (!this.sessionId) {
        throw new Error('No active session');
      }

      const response = await fetch(`${this.baseUrl}/sessions/${this.sessionId}/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'extract',
          selectors: ['h1', 'p', 'a']
        })
      });

      if (!response.ok) {
        throw new Error(`Data extraction failed: ${response.status}`);
      }

      const data = await response.json();
      this.addTestResult('Data Extraction', 'PASS', `Extracted data successfully: ${JSON.stringify(data).substring(0, 100)}...`);
    } catch (error) {
      this.addTestResult('Data Extraction', 'FAIL', error.message);
    }
  }

  async testScreenshot() {
    console.log('📸 Testing screenshot...');
    
    try {
      if (!this.sessionId) {
        throw new Error('No active session');
      }

      const response = await fetch(`${this.baseUrl}/sessions/${this.sessionId}/screenshot`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });

      if (!response.ok) {
        throw new Error(`Screenshot failed: ${response.status}`);
      }

      const data = await response.json();
      this.addTestResult('Screenshot', 'PASS', 'Screenshot taken successfully');
    } catch (error) {
      this.addTestResult('Screenshot', 'FAIL', error.message);
    }
  }

  async testComplexTask() {
    console.log('🤖 Testing complex task...');
    
    try {
      if (!this.sessionId) {
        throw new Error('No active session');
      }

      // Simulate a complex task: Navigate to Google, search for something
      const steps = [
        {
          type: 'navigate',
          url: 'https://www.google.com'
        },
        {
          type: 'click',
          selector: 'input[name="q"]'
        },
        {
          type: 'type',
          selector: 'input[name="q"]',
          text: 'BrowserBase test'
        }
      ];

      for (const step of steps) {
        const response = await fetch(`${this.baseUrl}/sessions/${this.sessionId}/actions`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(step)
        });

        if (!response.ok) {
          throw new Error(`Complex task step failed: ${response.status}`);
        }
      }

      this.addTestResult('Complex Task', 'PASS', 'Complex task executed successfully');
    } catch (error) {
      this.addTestResult('Complex Task', 'FAIL', error.message);
    }
  }

  async testErrorHandling() {
    console.log('⚠️ Testing error handling...');
    
    try {
      // Test with invalid session ID
      const response = await fetch(`${this.baseUrl}/sessions/invalid-session-id/actions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'navigate',
          url: 'https://example.com'
        })
      });

      if (response.status === 404 || response.status === 400) {
        this.addTestResult('Error Handling', 'PASS', 'Error handling works correctly');
      } else {
        throw new Error('Expected error response not received');
      }
    } catch (error) {
      this.addTestResult('Error Handling', 'FAIL', error.message);
    }
  }

  async cleanup() {
    console.log('🧹 Cleaning up...');
    
    try {
      if (this.sessionId) {
        await fetch(`${this.baseUrl}/sessions/${this.sessionId}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`
          }
        });
        console.log('✅ Session cleaned up');
      }
    } catch (error) {
      console.error('❌ Cleanup failed:', error);
    }
  }

  addTestResult(testName, status, message) {
    this.testResults.push({
      test: testName,
      status: status,
      message: message,
      timestamp: new Date().toISOString()
    });
  }

  generateReport() {
    console.log('\n📊 BrowserBase Test Report');
    console.log('========================');
    
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed = this.testResults.filter(r => r.status === 'FAIL').length;
    const total = this.testResults.length;
    
    console.log(`Total Tests: ${total}`);
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
    
    console.log('\nDetailed Results:');
    this.testResults.forEach(result => {
      const icon = result.status === 'PASS' ? '✅' : '❌';
      console.log(`${icon} ${result.test}: ${result.status}`);
      console.log(`   ${result.message}`);
    });
    
    // Save report to localStorage
    localStorage.setItem('browserbase_test_report', JSON.stringify({
      timestamp: new Date().toISOString(),
      results: this.testResults,
      summary: { total, passed, failed, successRate: (passed / total) * 100 }
    }));
  }

  setCredentials(apiKey, projectId) {
    this.apiKey = apiKey;
    this.projectId = projectId;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BrowserBaseTestSuite;
} else if (typeof window !== 'undefined') {
  window.BrowserBaseTestSuite = BrowserBaseTestSuite;
}

// Auto-run tests if credentials are available
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    const apiKey = localStorage.getItem('browserbase_api_key');
    const projectId = localStorage.getItem('browserbase_project_id');
    
    if (apiKey && projectId) {
      const tester = new BrowserBaseTestSuite();
      tester.setCredentials(apiKey, projectId);
      
      // Add test button to page
      const testButton = document.createElement('button');
      testButton.textContent = 'Run BrowserBase Tests';
      testButton.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        z-index: 1000;
        background: #007bff;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 5px;
        cursor: pointer;
      `;
      
      testButton.addEventListener('click', async () => {
        await tester.runAllTests();
        await tester.cleanup();
      });
      
      document.body.appendChild(testButton);
    }
  });
}
