# Ollama Setup Guide

This guide will help you set up Ollama to use a real local LLM with the AI Chat Agent extension.

## What is Ollama?

Ollama is a tool that runs large language models locally on your computer. It's perfect for privacy-focused AI applications since everything runs on your machine.

## Installation

### Windows
1. Go to https://ollama.ai/download
2. Download the Windows installer
3. Run the installer and follow the setup wizard
4. Ollama will start automatically after installation

### macOS
```bash
# Install via Homebrew
brew install ollama

# Or download from https://ollama.ai/download
```

### Linux
```bash
# Install via script
curl -fsSL https://ollama.ai/install.sh | sh

# Or download from https://ollama.ai/download
```

## Download a Model

After installation, you need to download a language model. Here are some recommended models:

### Small & Fast (2-4GB)
```bash
# Llama 3.2 (3B parameters) - Fast and efficient
ollama pull llama3.2:3b

# Gemma 2 (2B parameters) - Very fast
ollama pull gemma2:2b

# Mistral (7B parameters) - Good balance
ollama pull mistral:7b
```

### Medium & Balanced (7-8GB)
```bash
# Llama 3.2 (8B parameters) - Great for most tasks
ollama pull llama3.2:8b

# Codellama (7B parameters) - Good for coding tasks
ollama pull codellama:7b
```

### Large & Powerful (13GB+)
```bash
# Llama 3.2 (70B parameters) - Most capable
ollama pull llama3.2:70b

# CodeLlama (13B parameters) - Best for coding
ollama pull codellama:13b
```

## Starting Ollama

### Windows
Ollama should start automatically. If not:
1. Open Command Prompt or PowerShell
2. Run: `ollama serve`

### macOS/Linux
```bash
# Start Ollama server
ollama serve
```

The server will run on `http://localhost:11434`

## Testing Your Setup

1. Open a terminal/command prompt
2. Run: `ollama list` to see installed models
3. Test a model: `ollama run llama3.2:3b`
4. Type a message and press Enter to chat

## Using with the Extension

1. Make sure Ollama is running (`ollama serve`)
2. Open the AI Chat Agent extension
3. The extension will automatically detect Ollama
4. Start chatting! The AI will use your local model

## Troubleshooting

### "Ollama is not running" Error
- Make sure Ollama is installed and running
- Check if `ollama serve` is running in terminal
- Verify the server is accessible at `http://localhost:11434`

### "No models available" Error
- Download a model first: `ollama pull llama3.2:3b`
- Check available models: `ollama list`

### Performance Issues
- Try a smaller model (3B parameters instead of 8B)
- Close other applications to free up RAM
- Consider upgrading your hardware

### Model Not Found
- Check the exact model name: `ollama list`
- Pull the model: `ollama pull <model-name>`
- Wait for download to complete

## Recommended Models by Use Case

### General Web Automation
- **llama3.2:3b** - Fast and capable
- **llama3.2:8b** - Better reasoning, slower

### Coding Tasks
- **codellama:7b** - Good for programming
- **codellama:13b** - Best for complex coding

### Speed vs Quality Trade-off
- **Fast**: gemma2:2b, llama3.2:3b
- **Balanced**: llama3.2:8b, mistral:7b
- **Quality**: llama3.2:70b, codellama:13b

## Advanced Configuration

### Custom Model Names
```bash
# Create a custom model variant
ollama create my-model -f Modelfile
```

### Environment Variables
```bash
# Change default port
OLLAMA_HOST=0.0.0.0:8080 ollama serve

# Set custom model directory
OLLAMA_MODELS=/path/to/models ollama serve
```

## Privacy & Security

✅ **Benefits of Local LLM:**
- No data sent to external servers
- Complete privacy and control
- Works offline
- No API costs

⚠️ **Considerations:**
- Requires significant RAM (4GB+ recommended)
- Model downloads can be large (2-70GB)
- Processing speed depends on your hardware

## Getting Help

- Ollama Documentation: https://ollama.ai/docs
- Community: https://github.com/ollama/ollama
- Extension Issues: Check the extension's troubleshooting guide

---

Once Ollama is set up, your AI Chat Agent will have real AI reasoning capabilities running entirely on your computer! 🚀
