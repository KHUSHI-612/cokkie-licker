"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const body_parser_1 = __importDefault(require("body-parser"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const optimized_tracker_1 = require("./optimized-tracker");
const demo_data_1 = require("./demo-data");
// Load environment variables
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
// Middleware
app.use((0, helmet_1.default)({
    contentSecurityPolicy: false, // Allow inline styles for simplicity
}));
app.use((0, cors_1.default)());
app.use(body_parser_1.default.json());
app.use(body_parser_1.default.urlencoded({ extended: true }));
// Serve static files from public directory
app.use(express_1.default.static(path_1.default.join(__dirname, '../public')));
// Routes
app.get('/', (req, res) => {
    res.sendFile(path_1.default.join(__dirname, '../public/index.html'));
});
app.post('/api/analyze', async (req, res) => {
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
        if ((0, demo_data_1.isDemoUrl)(issueUrl) || issueUrl.includes('demo')) {
            console.log('Using demo data for demonstration');
            const demoData = (0, demo_data_1.createDemoAnalysisForUrl)(issueUrl);
            return res.json({
                success: true,
                data: demoData,
                demo: true
            });
        }
        try {
            // Use optimized analysis with caching and throttling
            const analysis = await (0, optimized_tracker_1.analyzeIssueOptimized)(owner, repo, parseInt(issueNumber));
            res.json({
                success: true,
                data: analysis,
                cached: (0, optimized_tracker_1.getCacheStats)().size > 0
            });
        }
        catch (apiError) {
            // If we hit rate limits, provide demo data with a notice
            if (apiError.status === 403 && apiError.message && apiError.message.includes('rate limit')) {
                console.log('GitHub API rate limit hit, providing demo data');
                const demoData = (0, demo_data_1.createDemoAnalysisForUrl)(issueUrl);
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
    }
    catch (error) {
        console.error('Error analyzing issue:', error);
        let errorMessage = 'An unexpected error occurred';
        if (error instanceof Error) {
            if (error.message.includes('404')) {
                errorMessage = 'Issue not found. Please check the URL and make sure the repository is public.';
            }
            else if (error.message.includes('403')) {
                errorMessage = 'Access denied. The repository might be private or you might need authentication.';
            }
            else if (error.message.includes('rate limit')) {
                errorMessage = 'GitHub API rate limit exceeded. Please try again later.';
            }
            else {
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
    const stats = (0, optimized_tracker_1.getCacheStats)();
    res.json({
        success: true,
        cache: stats
    });
});
app.post('/api/cache/clear', (req, res) => {
    (0, optimized_tracker_1.clearCache)();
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
    }
    catch (error) {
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
        cache: (0, optimized_tracker_1.getCacheStats)()
    });
});
// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Not Found' });
});
// Error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
});
// Start server
app.listen(PORT, () => {
    console.log(`🍪 Cookie Licker Detector running on http://localhost:${PORT}`);
    console.log(`Visit http://localhost:${PORT} to analyze GitHub issues`);
});
exports.default = app;
//# sourceMappingURL=server.js.map