# 🧠 LLM Upgrade Guide

## Current Status: Mock LLM
Your extension is currently using an intelligent mock LLM that provides realistic reasoning and action proposals. This avoids Content Security Policy (CSP) issues while maintaining the same interface.

## 🚀 To Upgrade to Real LLM

### Option 1: WebLLM (Browser-Based)

#### Step 1: Download WebLLM Locally
```bash
# Create a libs folder in your extension
mkdir libs
cd libs

# Download WebLLM files
wget https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.47/dist/webllm.min.js
wget https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.47/dist/webllm.wasm
```

#### Step 2: Update Manifest
Add to `manifest.json`:
```json
{
  "web_accessible_resources": [
    {
      "resources": [
        "libs/webllm.min.js",
        "libs/webllm.wasm",
        "overlay.css",
        "overlay.js"
      ],
      "matches": ["<all_urls>"]
    }
  ]
}
```

#### Step 3: Update sidepanel.html
```html
<script src="libs/webllm.min.js"></script>
<script src="local-llm.js"></script>
<script src="sidepanel.js"></script>
```

#### Step 4: Enable Real LLM
In `local-llm.js`, change:
```javascript
this.useRealLLM = true; // Change from false to true
```

### Option 2: Ollama (Local Server)

#### Step 1: Install Ollama
```bash
# Install Ollama
curl -fsSL https://ollama.ai/install.sh | sh

# Pull a model
ollama pull llama3.1:8b
```

#### Step 2: Update local-llm.js
Replace the mock implementation with:
```javascript
async generateResponse(task, pageContext) {
  const response = await fetch('http://localhost:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'llama3.1:8b',
      prompt: `Task: ${task}\nContext: ${JSON.stringify(pageContext)}`,
      stream: false
    })
  });
  
  const data = await response.json();
  return JSON.parse(data.response);
}
```

### Option 3: OpenAI API (Cloud)

#### Step 1: Add API Key Configuration
Create `config.js`:
```javascript
const OPENAI_API_KEY = 'your-api-key-here';
```

#### Step 2: Update local-llm.js
```javascript
async generateResponse(task, pageContext) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are an AI assistant that helps users interact with web pages...'
        },
        {
          role: 'user',
          content: `Task: ${task}\nContext: ${JSON.stringify(pageContext)}`
        }
      ]
    })
  });
  
  const data = await response.json();
  return JSON.parse(data.choices[0].message.content);
}
```

## 🎯 Current Mock LLM Features

Your current mock LLM provides:
- ✅ **Intelligent task analysis** based on keywords
- ✅ **Context-aware reasoning** using page elements
- ✅ **Safety assessment** for different action types
- ✅ **Confidence scoring** based on available elements
- ✅ **Realistic response format** matching real LLMs

## 🔧 Testing

Use `test-llm.html` to test any LLM implementation:
1. Open the test page
2. Click "Test LLM Initialization"
3. Click "Test LLM Response"
4. Check the results

## 💡 Benefits of Current Mock LLM

- **No CSP issues** - Works immediately
- **Fast response** - No network or model loading delays
- **Consistent behavior** - Predictable results
- **Privacy** - No external API calls
- **Cost-free** - No API fees

## 🚀 When to Upgrade

Consider upgrading to a real LLM when you need:
- **More complex reasoning** for unusual tasks
- **Natural language understanding** for vague instructions
- **Learning capabilities** from user feedback
- **Advanced context awareness** across multiple pages

The mock LLM handles most common tasks very well and provides a solid foundation for the extension!
