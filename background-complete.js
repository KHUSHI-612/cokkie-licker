// Background script for Cookie Licker Detector Chrome Extension

// Import Octokit (assuming it's bundled or loaded)
import { Octokit } from '@octokit/rest';

// Rate limit handler adapted for Chrome extension
class RateLimitHandler {
  constructor() {
    const githubToken = null; // TODO: Get from storage or options
    console.log('GitHub Token loaded:', githubToken ? `${githubToken.substring(0, 20)}...` : 'No token found');

    this.octokit = new Octokit({
      auth: githubToken,
      request: {
        timeout: 15000,
      }
    });
  }

  // Cached API request with throttling using Chrome storage
  async makeRequest(cacheKey, requestFn, ttlMinutes = 30) {
    // Check cache first
    const cached = await this.getFromCache(cacheKey);
    if (cached) {
      console.log(`Cache hit for: ${cacheKey}`);
      return cached;
    }

    // Queue the request to avoid hitting rate limits
    return new Promise((resolve, reject) => {
      this.requestQueue.push({
        resolve: (data) => {
          this.setCache(cacheKey, data, ttlMinutes);
          resolve(data);
        },
        reject,
        fn: requestFn
      });

      this.processQueue();
    });
  }

  async getFromCache(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        const cached = result[key];
        if (!cached) {
          resolve(null);
          return;
        }

        const now = Date.now();
        if (now - cached.timestamp > cached.ttl) {
          chrome.storage.local.remove([key]);
          resolve(null);
          return;
        }

        resolve(cached.data);
      });
    });
  }

  async setCache(key, data, ttlMinutes) {
    const ttl = ttlMinutes * 60 * 1000; // Convert to milliseconds
    const cacheData = {
      data,
      timestamp: Date.now(),
      ttl
    };

    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: cacheData }, resolve);
    });
  }

  // Request queue for throttling
  requestQueue = [];
  isProcessingQueue = false;
  lastRequestTime = 0;
  MIN_REQUEST_INTERVAL = 1000; // 1 second between requests

  async processQueue() {
    if (this.isProcessingQueue || this.requestQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.requestQueue.length > 0) {
      const request = this.requestQueue.shift();
      if (!request) break;

      try {
        // Throttle requests
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        if (timeSinceLastRequest < this.MIN_REQUEST_INTERVAL) {
          await this.sleep(this.MIN_REQUEST_INTERVAL - timeSinceLastRequest);
        }

        console.log(`Making API request (${this.requestQueue.length + 1} in queue)`);
        const result = await request.fn();
        this.lastRequestTime = Date.now();
        request.resolve(result);

        // Add small delay between requests
        if (this.requestQueue.length > 0) {
          await this.sleep(500);
        }

      } catch (error) {
        console.warn('API request failed:', error.message);
        request.reject(error);

        // If rate limited, wait longer before next request
        if (error.status === 403 && error.message?.includes('rate limit')) {
          console.log('Rate limit detected, waiting 60 seconds...');
          await this.sleep(60000);
        }
      }
    }

    this.isProcessingQueue = false;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // API methods
  async getIssue(owner, repo, issueNumber) {
    return this.makeRequest(
      `issue-${owner}-${repo}-${issueNumber}`,
      () => this.octokit.issues.get({ owner, repo, issue_number: issueNumber }),
      60
    );
  }

  async getCommits(owner, repo, author, since, limit = 50) {
    return this.makeRequest(
      `commits-${owner}-${repo}-${author}-${since}`,
      () => this.octokit.repos.listCommits({
        owner,
        repo,
        author,
        since,
        per_page: Math.min(limit, 100)
      }),
      30
    );
  }

  async getPulls(owner, repo, limit = 30) {
    return this.makeRequest(
      `pulls-${owner}-${repo}`,
      () => this.octokit.pulls.list({
        owner,
        repo,
        state: 'all',
        per_page: Math.min(limit, 100),
        sort: 'updated',
        direction: 'desc'
      }),
      15
    );
  }

  async getIssueTimeline(owner, repo, issueNumber) {
    return this.makeRequest(
      `timeline-${owner}-${repo}-${issueNumber}`,
      () => this.octokit.issues.listEventsForTimeline({ owner, repo, issue_number: issueNumber }),
      120
    );
  }

  async getAllCommits(owner, repo, since, limit = 50) {
    return this.makeRequest(
      `all-commits-${owner}-${repo}-${since}`,
      () => this.octokit.repos.listCommits({
        owner,
        repo,
        since,
        per_page: Math.min(limit, 100)
      }),
      15
    );
  }

  async getBranches(owner, repo) {
    return this.makeRequest(
      `branches-${owner}-${repo}`,
      () => this.octokit.repos.listBranches({
        owner,
        repo,
        per_page: 100
      }),
      60
    );
  }

  async getCommitsFromBranch(owner, repo, branch, since, limit = 50) {
    return this.makeRequest(
      `commits-${owner}-${repo}-${branch}-${since}`,
      () => this.octokit.repos.listCommits({
        owner,
        repo,
        sha: branch,
        since,
        per_page: Math.min(limit, 100)
      }),
      30
    );
  }

  async getCommitByApiUrl(url) {
    return this.makeRequest(
      `commit-url-${url}`,
      () => this.octokit.request(`GET ${url}`),
      60
    );
  }

  clearCache() {
    return chrome.storage.local.clear();
  }

  async getCacheStats() {
    return new Promise((resolve) => {
      chrome.storage.local.get(null, (items) => {
        resolve({
          size: Object.keys(items).length,
          keys: Object.keys(items)
        });
      });
    });
  }
}

// Initialize rate limit handler
const rateLimitHandler = new RateLimitHandler();

// Utility functions
function generateStatusBar(score) {
  const segments = 10;
  const filledSegments = Math.round((score / 100) * segments);
  const emptySegments = segments - filledSegments;

  const filled = '▮'.repeat(filledSegments);
  const empty = '▯'.repeat(emptySegments);

  return `[${filled}${empty}]`;
}

// Demo data (adapted from demo-data.ts)
const demoAnalysis = {
  issue: {
    number: 42,
    title: "Implement Cookie Licker Detection Algorithm",
    url: "https://github.com/demo/repo/issues/42",
    createdAt: "2024-09-15T10:30:00Z",
    state: "open",
    assignees: ["alice", "bob", "charlie"]
  },
  repository: {
    owner: "demo",
    repo: "awesome-project",
    url: "https://github.com/demo/awesome-project"
  },
  userStatuses: [
    {
      username: "alice",
      consistencyScore: 85,
      prDurationHours: 48,
      baselineRate: 3.2,
      currentRate: 2.8,
      isCookieLicking: false,
      statusBar: "[▮▮▮▮▮▮▮▮▯▯]",
      lastActivity: new Date("2024-10-03T15:45:00Z"),
      lastCommitDate: new Date("2024-10-03T16:20:00Z"),
      assignmentDate: new Date("2024-09-16T09:00:00Z"),
      scoreBreakdown: {
        pointsAwarded: [
          { points: 100, reason: "Base consistency score for assigned developer" },
          { points: 0, reason: "Maintaining good activity rate (2.8 vs 3.2 commits/week)" },
          { points: 0, reason: "Working within recommended timeframe (2.0 days, under 3-day guideline)" }
        ],
        pointsDeducted: [
          { points: 15, reason: "Activity rate decreased by 13% compared to baseline (2.80 vs 3.20 commits/week)" }
        ],
        finalScore: 85
      },
      commits: [
        {
          sha: "abc123f",
          message: "Add initial cookie detection logic #42",
          date: "2024-10-03T15:45:00Z",
          url: "https://github.com/demo/awesome-project/commit/abc123f"
        },
        {
          sha: "def456a",
          message: "Fix edge case in detection algorithm #42",
          date: "2024-10-02T09:20:00Z",
          url: "https://github.com/demo/awesome-project/commit/def456a"
        }
      ]
    },
    // ... other demo users
  ],
  summary: {
    totalAssignees: 3,
    cookieLickers: 1,
    averageScore: 48,
    mostActiveUser: "alice",
    leastActiveUser: "charlie"
  },
  linkedPRs: [
    {
      number: 123,
      title: "Implement cookie detection features",
      url: "https://github.com/demo/awesome-project/pull/123",
      state: "open",
      author: "alice"
    }
  ]
};

function isDemoUrl(url) {
  return url.includes('demo/') || url.includes('example') || url === 'demo';
}

function createDemoAnalysisForUrl(url) {
  const issueMatch = url.match(/\/issues\/(\d+)$/);
  const issueNumber = issueMatch && issueMatch[1] ? parseInt(issueMatch[1]) : 42;

  return {
    ...demoAnalysis,
    issue: {
      ...demoAnalysis.issue,
      number: issueNumber,
      url: url
    }
  };
}

// Full analysis functions adapted from the original TypeScript code

function createEmptyAnalysis(issue, owner, repo) {
  return {
    issue: {
      number: issue.number,
      title: issue.title,
      url: issue.html_url,
      createdAt: issue.created_at,
      state: issue.state,
      assignees: []
    },
    repository: { owner, repo, url: `https://github.com/${owner}/${repo}` },
    userStatuses: [],
    summary: { totalAssignees: 0, cookieLickers: 0, averageScore: 0, mostActiveUser: null, leastActiveUser: null },
    linkedPRs: []
  };
}

function findLinkedPRsSimple(prs, issue) {
  const issueRegex = new RegExp(`#${issue.number}\\b`);
  const linkedPRs = [];

  for (const pr of prs.slice(0, 10)) {
    if (issueRegex.test(pr.body || '') || issueRegex.test(pr.title || '')) {
      linkedPRs.push({
        number: pr.number,
        title: pr.title,
        url: pr.html_url,
        state: pr.state,
        author: pr.user?.login || 'unknown',
        created_at: pr.created_at,
        updated_at: pr.updated_at
      });
    }
  }

  return linkedPRs.slice(0, 5);
}

function getBranchScore(branchName, username) {
  let score = 0;
  const lowerBranch = branchName.toLowerCase();
  const lowerUser = username.toLowerCase();

  if (lowerBranch.includes(lowerUser)) score += 100;
  if (lowerBranch.startsWith('feature/') || lowerBranch.startsWith('feat/')) score += 50;
  if (lowerBranch.startsWith('fix/') || lowerBranch.startsWith('bugfix/')) score += 50;
  if (lowerBranch.startsWith(`${lowerUser}/`)) score += 80;
  if (lowerBranch.includes('issue') || lowerBranch.includes('pr-')) score += 30;
  if (lowerBranch.includes('add-') || lowerBranch.includes('implement-')) score += 25;
  if (lowerBranch.includes('release') || lowerBranch.match(/\d+\.\d+/)) score += 10;
  if (lowerBranch.match(/202[3-5]/)) score += 20;

  return score;
}

async function getUserAssignmentDate(owner, repo, issueNumber, username) {
  try {
    const { data: timeline } = await rateLimitHandler.getIssueTimeline(owner, repo, issueNumber);

    for (const event of timeline) {
      if (event.event === 'assigned' && event.assignee?.login === username && event.created_at) {
        return new Date(event.created_at);
      }
    }

    return null;
  } catch (error) {
    console.warn(`Could not fetch assignment date for ${username}:`, error);
    return null;
  }
}

async function analyzeUserOptimizedWithPRs(owner, repo, username, issue, userPRs) {
  const issueCreatedAt = new Date(issue.created_at);
  const assignmentDate = await getUserAssignmentDate(owner, repo, issue.number, username);
  const effectiveStartDate = assignmentDate || issueCreatedAt;

  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  let totalCommits = 0;
  let issueCommits = 0;
  let lastActivityDate = null;
  let lastCommitDate = null;
  const recentCommits = [];

  try {
    let allUserCommits = [];

    // Get commits from default branch
    console.log(`Searching for commits by ${username} in default branch...`);
    let { data: commits } = await rateLimitHandler.getCommits(owner, repo, username, ninetyDaysAgo.toISOString(), 50);
    allUserCommits.push(...commits);
    console.log(`Found ${commits.length} commits in default branch`);

    // Get branches and search other branches
    try {
      console.log(`Fetching branches for ${owner}/${repo}...`);
      const { data: branches } = await rateLimitHandler.getBranches(owner, repo);
      console.log(`Found ${branches.length} branches to search`);

      const branchesToSearch = branches.filter(branch =>
        branch.name !== 'main' && branch.name !== 'master' && branch.name !== 'develop'
      );

      const sortedBranches = branchesToSearch.sort((a, b) => {
        const aScore = getBranchScore(a.name, username);
        const bScore = getBranchScore(b.name, username);
        return bScore - aScore;
      });

      console.log(`Searching ${Math.min(sortedBranches.length, 20)} prioritized branches for ${username} commits`);

      const branchLimit = Math.min(sortedBranches.length, 20);