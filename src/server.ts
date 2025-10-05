import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bodyParser from 'body-parser';
import path from 'path';
import dotenv from 'dotenv';
import { analyzeIssueFromURL } from './web-tracker';
import { analyzeIssueOptimized, getCacheStats, clearCache } from './optimized-tracker';
import { isDemoUrl, createDemoAnalysisForUrl } from './demo-data';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Allow inline styles for simplicity
}));
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '../public')));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.post('/api/analyze', async (req, res): Promise<any> => {
  try {
    const { issueUrl } = req.body;
    
    if (!issueUrl) {
      res.status(400).json({ error: 'Issue URL is required' });
      return;
    }

    // Validate GitHub issue URL format
    const urlRegex = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)$/;
    const match = issueUrl.match(urlRegex);
    
    if (!match) {
      res.status(400).json({ 
        error: 'Invalid GitHub issue URL format. Expected: https://github.com/owner/repo/issues/123' 
      });
      return;
    }

    const [, owner, repo, issueNumber] = match;
    
    console.log(`Analyzing issue: ${owner}/${repo}#${issueNumber}`);
    
    // Check if this is a demo URL or if we should use demo mode
    if (isDemoUrl(issueUrl) || issueUrl.includes('demo')) {
      console.log('Using demo data for demonstration');
      const demoData = createDemoAnalysisForUrl(issueUrl);
      return res.json({
        success: true,
        data: demoData,
        demo: true
      });
    }
    
    try {
      // Use optimized analysis with caching and throttling
      const analysis = await analyzeIssueOptimized(owner, repo, parseInt(issueNumber));
      
      res.json({
        success: true,
        data: analysis,
        cached: getCacheStats().size > 0
      });
    } catch (apiError: any) {
      // If we hit rate limits, provide demo data with a notice
      if (apiError.status === 403 && apiError.message && apiError.message.includes('rate limit')) {
        console.log('GitHub API rate limit hit, providing demo data');
        const demoData = createDemoAnalysisForUrl(issueUrl);
        return res.json({
          success: true,
          data: demoData,
          demo: true,
          rateLimited: true,
          message: 'GitHub API rate limit exceeded. Showing demo data instead. Add a GITHUB_TOKEN to your .env file for higher rate limits (5000/hour vs 60/hour).'
        });
      }
      throw apiError; // Re-throw other errors
    }
    
  } catch (error) {
    console.error('Error analyzing issue:', error);
    
    let errorMessage = 'An unexpected error occurred';
    
    if (error instanceof Error) {
      if (error.message.includes('404')) {
        errorMessage = 'Issue not found. Please check the URL and make sure the repository is public.';
      } else if (error.message.includes('403')) {
        errorMessage = 'Access denied. The repository might be private or you might need authentication.';
      } else if (error.message.includes('rate limit')) {
        errorMessage = 'GitHub API rate limit exceeded. Please try again later.';
      } else {
        errorMessage = error.message;
      }
    }
    
    res.status(500).json({ 
      success: false, 
      error: errorMessage 
    });
    return;
  }
});

// Cache management endpoints
app.get('/api/cache/stats', (req, res) => {
  const stats = getCacheStats();
  res.json({
    success: true,
    cache: stats
  });
});

app.post('/api/cache/clear', (req, res) => {
  clearCache();
  res.json({
    success: true,
    message: 'Cache cleared successfully'
  });
});

// Test GitHub API rate limit
app.get('/api/test-rate-limit', async (req, res) => {
  try {
    const { Octokit } = require('@octokit/rest');
    const octokit = new Octokit({
      auth: process.env.GITHUB_TOKEN
    });
    
    const { data } = await octokit.rateLimit.get();
    res.json({
      success: true,
      rateLimit: data.rate,
      hasToken: !!process.env.GITHUB_TOKEN,
      tokenPrefix: process.env.GITHUB_TOKEN ? process.env.GITHUB_TOKEN.substring(0, 20) + '...' : null
    });
  } catch (error: any) {
    res.json({
      success: false,
      error: error.message,
      hasToken: !!process.env.GITHUB_TOKEN
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: require('../package.json').version,
    cache: getCacheStats()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🍪 Cookie Licker Detector running on http://localhost:${PORT}`);
  console.log(`Visit http://localhost:${PORT} to analyze GitHub issues`);
});

export default app;