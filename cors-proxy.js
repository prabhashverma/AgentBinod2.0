const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const PORT = 3000;

// Enable CORS for all routes
app.use(cors({
    origin: true, // Allow all origins
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin']
}));

// Additional CORS headers and debugging
app.use((req, res, next) => {
    console.log(`📡 Request: ${req.method} ${req.url} from ${req.headers.origin || 'unknown'}`);
    
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    if (req.method === 'OPTIONS') {
        console.log('✅ Handling OPTIONS preflight request');
        res.sendStatus(200);
    } else {
        console.log('➡️ Forwarding request to Ollama');
        next();
    }
});

// Simple proxy without complex middleware
app.use('/', createProxyMiddleware({
    target: 'http://localhost:11434',
    changeOrigin: true,
    secure: false,
    onProxyReq: (proxyReq, req, res) => {
        console.log(`Proxying ${req.method} ${req.url} to Ollama`);
    },
    onProxyRes: (proxyRes, req, res) => {
        console.log(`📡 Response from Ollama: ${proxyRes.statusCode} ${proxyRes.statusMessage}`);
        // Set CORS headers on response
        proxyRes.headers['Access-Control-Allow-Origin'] = '*';
        proxyRes.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
        proxyRes.headers['Access-Control-Allow-Headers'] = 'Origin, X-Requested-With, Content-Type, Accept, Authorization';
    },
    onError: (err, req, res) => {
        console.error('Proxy error:', err);
        res.status(500).json({ error: 'Proxy error', details: err.message });
    }
}));

app.listen(PORT, () => {
    console.log(`🚀 CORS Proxy server running on http://localhost:${PORT}`);
    console.log(`🔗 Proxying requests to Ollama at http://localhost:11434`);
    console.log(`🌐 CORS enabled for all origins`);
    console.log(`📋 Usage: Change your Ollama URL to http://localhost:${PORT}`);
});
