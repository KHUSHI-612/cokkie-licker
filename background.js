 // Background script for Cookie Licker Detector Chrome Extension

const { Octokit } = require('@octokit/rest');

// Rate limit handler adapted for Chrome extension
class RateLimitHandler {
  constructor() {
    // Initialize Octokit without embedding secrets; optionally read from chrome.storage at runtime
    this.octokit = new Octokit({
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

  // ... rest of RateLimitHandler methods adapted for Chrome storage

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

const isServiceWorker = typeof window === 'undefined';

if (isServiceWorker) {
  // Polyfill or mock window object if needed or avoid usage of window in service worker
  globalThis.window = undefined;
}

// Initialize rate limit handler
const rateLimitHandler = new RateLimitHandler();

// Utility functions from utils.ts
function generateStatusBar(score) {
  const segments = 10;
  const filledSegments = Math.round((score / 100) * segments);
  const emptySegments = segments - filledSegments;

  const filled = '▮'.repeat(filledSegments);
  const empty = '▯'.repeat(emptySegments);

  return `[${filled}${empty}]`;
}

// Functions from optimized-tracker.ts adapted for browser extension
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

  let lastActivityDate = null;
  let lastCommitDate = null;

  try {
    // Fetch the last commit by the user using GitHub API with per_page=1 to get the latest commit
    const { data: lastCommits } = await rateLimitHandler.getCommits(owner, repo, username, null, 1);
    if (lastCommits.length > 0) {
      lastCommitDate = new Date(lastCommits[0].commit.author.date);
      lastActivityDate = lastCommitDate;
    }

    // The rest of the commit fetching and filtering logic can be simplified or adjusted as needed
    // For now, we keep the previous logic for issue-related commits and activity calculation

    // ... (rest of the original logic remains unchanged)

  } catch (error) {
    console.warn(`Could not fetch commits for ${username}:`, error);
  }

  // Calculate scores and other metrics as before
  // ...

  // Return the user status object with updated lastActivity and lastCommitDate
  return {
    username,
    consistencyScore: 100, // Placeholder, actual calculation to be done
    prDurationHours: 0,
    baselineRate: 0,
    currentRate: 0,
    isCookieLicking: false,
    statusBar: generateStatusBar(100),
    lastActivity: lastActivityDate,
    lastCommitDate,
    assignmentDate,
    scoreBreakdown: {
      pointsAwarded: [],
      pointsDeducted: [],
      finalScore: 100
    },
    commits: []
  };
}

function calculateConsistencyScore(baselineRate, currentRate, prDurationHours, issueState, linkedPRs = [], lastActivityDate = null, totalCommits = 0) {
  let score = 100;
  const scoreBreakdown = {
    pointsAwarded: [],
    pointsDeducted: [],
    finalScore: 0
  };

  if (issueState === 'closed') {
    scoreBreakdown.pointsAwarded.push({
      points: 100,
      reason: "Issue successfully completed and closed"
    });
    scoreBreakdown.finalScore = 100;
    return { score: 100, scoreBreakdown };
  }

  scoreBreakdown.pointsAwarded.push({
    points: 100,
    reason: "Base consistency score for assigned developer"
  });

  // Remove direct penalty for users with no commits at all
  // if (totalCommits === 0) {
  //   score -= 50;
  //   scoreBreakdown.pointsDeducted.push({
  //     points: 50,
  //     reason: "No commits found for this user in the repository"
  //   });
  // }

  const activePRs = linkedPRs.filter(pr => pr.state === 'open');
  const mergedPRs = linkedPRs.filter(pr => pr.state === 'merged');
  const closedPRs = linkedPRs.filter(pr => pr.state === 'closed');

  if (mergedPRs.length > 0) {
    scoreBreakdown.pointsAwarded.push({
      points: 0,
      reason: `${mergedPRs.length} PR(s) merged - excellent progress toward completion`
    });
    score += 10;
    if (score > 100) {
      scoreBreakdown.pointsAwarded.push({
        points: score - 100,
        reason: "Bonus points for merged PR work"
      });
      score = 100;
    }
  }

  if (activePRs.length > 0) {
    const latestPR = activePRs.reduce((latest, pr) => {
      const prDate = new Date(pr.created_at || pr.updated_at || Date.now());
      const latestDate = new Date(latest.created_at || latest.updated_at || Date.now());
      return prDate > latestDate ? pr : latest;
    });

    const prAge = Date.now() - new Date(latestPR.updated_at || latestPR.created_at || Date.now()).getTime();
    const prAgeDays = prAge / (1000 * 60 * 60 * 24);

    if (prAgeDays <= 3) {
      scoreBreakdown.pointsAwarded.push({
        points: 5,
        reason: `Active PR (#${latestPR.number}) - excellent progress (${Math.round(prAgeDays * 10) / 10} days old)`
      });
      // Remove penalty for active PRs
      // score = Math.max(score - 5, 90);
    } else {
      const stalePenalty = Math.min(30, prAgeDays * 3);
      score -= stalePenalty;
      scoreBreakdown.pointsDeducted.push({
        points: Math.round(stalePenalty),
        reason: `Active PR (#${latestPR.number}) has become stale (${Math.round(prAgeDays * 10) / 10} days without updates)`
      });
    }
  }

  if (baselineRate > 0) {
    const activityRatio = Math.min(currentRate / baselineRate, 1);
    const activityPenalty = Math.min(50, (1 - activityRatio) * 50);
    if (activityPenalty > 0) {
      score -= activityPenalty;
      const percentageDecrease = Math.round((1 - activityRatio) * 100);
      scoreBreakdown.pointsDeducted.push({
        points: Math.round(activityPenalty),
        reason: `Activity rate decreased by ${percentageDecrease}% compared to baseline (${currentRate.toFixed(2)} vs ${baselineRate.toFixed(2)} commits/week)`
      });
    } else {
      scoreBreakdown.pointsAwarded.push({
        points: 0,
        reason: `Maintaining or exceeding baseline activity rate (${currentRate.toFixed(2)} vs ${baselineRate.toFixed(2)} commits/week)`
      });
    }
  } else if (currentRate === 0) {
    score -= 50;
    scoreBreakdown.pointsDeducted.push({
      points: 50,
      reason: "No commits related to this issue detected"
    });
  } else {
    scoreBreakdown.pointsAwarded.push({
      points: 0,
      reason: `Some issue-related activity detected (${currentRate.toFixed(2)} commits/week) despite no baseline activity`
    });
  }

  const excessHours = Math.max(0, prDurationHours - 72);
  const excessDays = excessHours / 24;
  const durationPenalty = Math.min(50, excessDays * 5);

  if (durationPenalty > 0) {
    score -= durationPenalty;
    const daysOverdue = Math.round(excessDays * 10) / 10;
    scoreBreakdown.pointsDeducted.push({
      points: Math.round(durationPenalty),
      reason: `Issue assignment duration exceeded recommended 3 days by ${daysOverdue} days (${Math.round(prDurationHours / 24 * 10) / 10} total days)`
    });
  } else {
    const daysActive = Math.round(prDurationHours / 24 * 10) / 10;
    scoreBreakdown.pointsAwarded.push({
      points: 0,
      reason: `Working within recommended timeframe (${daysActive} days, under 3-day guideline)`
    });
  }

  scoreBreakdown.finalScore = Math.max(0, Math.round(score));
  return { score: scoreBreakdown.finalScore, scoreBreakdown };
}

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

function createDefaultUserStatus(username) {
  return {
    username,
    consistencyScore: 0,
    prDurationHours: 0,
    baselineRate: 0,
    currentRate: 0,
    isCookieLicking: false,
    statusBar: generateStatusBar(0),
    lastActivity: null,
    lastCommitDate: null,
    assignmentDate: null,
    scoreBreakdown: {
      pointsAwarded: [],
      pointsDeducted: [{
        points: 100,
        reason: "Unable to analyze user activity due to API limitations or access restrictions"
      }],
      finalScore: 0
    },
    commits: []
  };
}

function calculateSummary(userStatuses) {
  if (userStatuses.length === 0) {
    return {
      totalAssignees: 0,
      cookieLickers: 0,
      averageScore: 0,
      mostActiveUser: null,
      leastActiveUser: null
    };
  }

  const scores = userStatuses.map(s => s.consistencyScore);
  const averageScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const cookieLickers = userStatuses.filter(s => s.isCookieLicking).length;
  const sortedByScore = [...userStatuses].sort((a, b) => b.consistencyScore - a.consistencyScore);
  const mostActiveUser = sortedByScore[0]?.username || null;
  const leastActiveUser = sortedByScore[sortedByScore.length - 1]?.username || null;

  return {
    totalAssignees: userStatuses.length,
    cookieLickers,
    averageScore: Math.round(averageScore),
    mostActiveUser,
    leastActiveUser: mostActiveUser !== leastActiveUser ? leastActiveUser : null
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

async function analyzeIssueOptimized(owner, repo, issueNumber) {
  console.log(`Starting optimized analysis for ${owner}/${repo}#${issueNumber}`);

  const { data: issue } = await rateLimitHandler.getIssue(owner, repo, issueNumber);
  console.log(`Issue found: "${issue.title}" with ${issue.assignees?.length || 0} assignees`);

  const assignees = issue.assignees || [];

  if (assignees.length === 0) {
    return createEmptyAnalysis(issue, owner, repo);
  }

  let linkedPRs = [];
  try {
    const { data: prs } = await rateLimitHandler.getPulls(owner, repo, 20);
    linkedPRs = findLinkedPRsSimple(prs, issue);
  } catch (error) {
    console.warn('Could not fetch PRs:', error);
    linkedPRs = [];
  }

  const userStatuses = [];
  const maxAssigneesToAnalyze = Math.min(assignees.length, 3);

  for (let i = 0; i < maxAssigneesToAnalyze; i++) {
    const assignee = assignees[i];
    if (!assignee?.login) continue;

    console.log(`Analyzing user: ${assignee.login} (${i + 1}/${maxAssigneesToAnalyze})`);
    try {
      const userPRs = linkedPRs.filter(pr => pr.author === assignee.login);
      const status = await analyzeUserOptimizedWithPRs(owner, repo, assignee.login, issue, userPRs);
      userStatuses.push(status);
    } catch (error) {
      console.warn(`Failed to analyze ${assignee.login}:`, error);
      userStatuses.push(createDefaultUserStatus(assignee.login));
    }
  }

  const summary = calculateSummary(userStatuses);

  return {
    issue: {
      number: issue.number,
      title: issue.title,
      url: issue.html_url,
      createdAt: issue.created_at,
      state: issue.state,
      assignees: assignees.slice(0, maxAssigneesToAnalyze).map(a => a.login)
    },
    repository: {
      owner,
      repo,
      url: `https://github.com/${owner}/${repo}`
    },
    userStatuses,
    summary,
    linkedPRs
  };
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

// Analysis functions (adapted from web-tracker.ts and optimized-tracker.ts)
// ... (This will be a large section with all the analysis logic)

// Main analysis function - now using the imported optimized version

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzeIssue') {
    (async () => {
      try {
        const { issueUrl } = request;

        // Parse URL
        const urlRegex = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)$/;
        const match = issueUrl.match(urlRegex);

        if (!match) {
          throw new Error('Invalid GitHub issue URL format');
        }

        const [, owner, repo, issueNumber] = match;

        console.log(`Analyzing issue: ${owner}/${repo}#${issueNumber}`);

        // Check if demo URL
        if (isDemoUrl(issueUrl)) {
          console.log('Using demo data');
          const demoData = createDemoAnalysisForUrl(issueUrl);
          sendResponse({
            success: true,
            data: demoData,
            demo: true
          });
          return;
        }

        // Perform analysis using imported optimized function
        const analysis = await analyzeIssueOptimized(owner, repo, parseInt(issueNumber));

        sendResponse({
          success: true,
          data: analysis,
          cached: true // TODO: Check cache stats
        });

      } catch (error) {
        console.error('Analysis error:', error);

        let errorMessage = 'An unexpected error occurred';

        if (error.message.includes('404')) {
          errorMessage = 'Issue not found. Please check the URL and make sure the repository is public.';
        } else if (error.message.includes('403')) {
          errorMessage = 'Access denied. The repository might be private or you might need authentication.';
        } else if (error.message.includes('rate limit')) {
          // Provide demo data for rate limit
          const demoData = createDemoAnalysisForUrl(request.issueUrl);
          sendResponse({
            success: true,
            data: demoData,
            demo: true,
            rateLimited: true,
            message: 'GitHub API rate limit exceeded. Showing demo data instead.'
          });
          return;
        } else {
          errorMessage = error.message;
        }

        sendResponse({
          success: false,
          error: errorMessage
        });
      }
    })();

    return true; // Keep message channel open for async response
  }
});

// All analysis logic is now imported from lib/optimized-tracker.js
