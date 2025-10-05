// Background script for Cookie Licker Detector Chrome Extension
console.log('Background script loaded successfully');

// Basic message listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received:', request);
  
  if (request.action === 'analyzeIssue') {
    analyzeGitHubIssue(request.issueUrl)
      .then(result => {
        sendResponse({
          success: true,
          data: result
        });
      })
      .catch(error => {
        console.error('Analysis error:', error);
        sendResponse({
          success: false,
          error: error.message
        });
      });
    return true; // Keep message channel open for async response
  }
});

// Function to analyze GitHub issue
async function analyzeGitHubIssue(issueUrl) {
  try {
    // Parse the GitHub URL
    const urlMatch = issueUrl.match(/^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)$/);
    if (!urlMatch) {
      throw new Error('Invalid GitHub issue URL format');
    }
    
    const [, owner, repo, issueNumber] = urlMatch;
    console.log(`Analyzing issue: ${owner}/${repo}#${issueNumber}`);
    
    // Fetch issue data from GitHub API
    const issueResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${issueNumber}`);
    if (!issueResponse.ok) {
      throw new Error(`Failed to fetch issue: ${issueResponse.status} ${issueResponse.statusText}`);
    }
    
    const issue = await issueResponse.json();
    
    // Check if issue has assignees
    if (!issue.assignees || issue.assignees.length === 0) {
      console.log('No assignees found for this issue');
      return {
        issue: {
          number: issue.number,
          title: issue.title,
          url: issue.html_url,
          createdAt: issue.created_at,
          state: issue.state,
          assignees: []
        },
        repository: {
          owner: owner,
          repo: repo,
          url: `https://github.com/${owner}/${repo}`
        },
        userStatuses: [],
        summary: {
          totalAssignees: 0,
          cookieLickers: 0,
          averageScore: 0,
          mostActiveUser: null,
          leastActiveUser: null
        },
        linkedPRs: []
      };
    }
    
    // Analyze each assignee
    const userStatuses = [];
    for (const assignee of issue.assignees.slice(0, 3)) { // Limit to 3 assignees
      const userStatus = await analyzeUser(owner, repo, assignee.login, issue);
      userStatuses.push(userStatus);
    }
    
    // Calculate summary
    const summary = calculateSummary(userStatuses);
    
    return {
      issue: {
        number: issue.number,
        title: issue.title,
        url: issue.html_url,
        createdAt: issue.created_at,
        state: issue.state,
        assignees: issue.assignees.map(a => a.login)
      },
      repository: {
        owner: owner,
        repo: repo,
        url: `https://github.com/${owner}/${repo}`
      },
      userStatuses: userStatuses,
      summary: summary,
      linkedPRs: []
    };
    
  } catch (error) {
    console.error('Error analyzing issue:', error);
    throw error;
  }
}

// Function to analyze a specific user
async function analyzeUser(owner, repo, username, issue) {
  try {
    // Get user's commits in the last 90 days
    const since = new Date();
    since.setDate(since.getDate() - 90);
    
    const commitsResponse = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/commits?author=${username}&since=${since.toISOString()}&per_page=100`
    );
    
    let totalCommits = 0;
    let lastActivity = null;
    
    if (commitsResponse.ok) {
      const commits = await commitsResponse.json();
      totalCommits = commits.length;
      if (commits.length > 0) {
        lastActivity = commits[0].commit.author.date;
      }
    }
    
    // Calculate baseline rate (commits per week over 90 days)
    const baselineRate = totalCommits / 13; // 90 days ≈ 13 weeks

    // Calculate days since assignment
    const assignmentDate = new Date(issue.created_at);
    const hoursSinceRef = (Date.now() - (lastActivity ? new Date(lastActivity).getTime() : assignmentDate.getTime())) / (1000 * 60 * 60);
    const daysInactive = Math.max(0, Math.floor(hoursSinceRef / 24));

    // Rule-based scoring per request
    let score = 100;
    const pointsAwarded = [];
    const pointsDeducted = [];

    // +25 if assigned
    pointsAwarded.push({ points: 25, reason: 'Assigned to user' });
    score += 25;

    // Commit-based adjustments (approximate: any repo commit by user)
    if (totalCommits <= 0) {
      pointsDeducted.push({ points: 50, reason: 'No commits made' });
      score -= 50;
    } else {
      pointsAwarded.push({ points: 40, reason: 'Commits made' });
      score += 40;
    }

    // Inactivity decay: 1 point per day inactive
    if (daysInactive > 0) {
      const decay = Math.min(100, daysInactive * 1);
      pointsDeducted.push({ points: decay, reason: `${daysInactive} day(s) inactive` });
      score -= decay;
    }

    // Clamp and round
    score = Math.max(0, Math.min(100, Math.round(score)));

    // Determine if cookie licking (simple heuristic)
    const isCookieLicking = daysInactive > 7 && score < 30;

    return {
      username: username,
      consistencyScore: score,
      prDurationHours: hoursSinceRef,
      baselineRate: Math.round(baselineRate * 100) / 100,
      currentRate: 0,
      isCookieLicking: isCookieLicking,
      statusBar: generateStatusBar(score),
      lastActivity: lastActivity,
      lastCommitDate: lastActivity,
      assignmentDate: assignmentDate.toISOString(),
      scoreBreakdown: {
        pointsAwarded,
        pointsDeducted,
        finalScore: score
      },
      commits: []
    };
    
  } catch (error) {
    console.error(`Error analyzing user ${username}:`, error);
    return {
      username: username,
      consistencyScore: 0,
      prDurationHours: 0,
      baselineRate: 0,
      currentRate: 0,
      isCookieLicking: true,
      statusBar: "[▯▯▯▯▯▯▯▯▯▯]",
      lastActivity: null,
      lastCommitDate: null,
      assignmentDate: null,
      scoreBreakdown: {
        pointsAwarded: [],
        pointsDeducted: [{ points: 100, reason: "Unable to analyze user activity due to API limitations" }],
        finalScore: 0
      },
      commits: []
    };
  }
}

// Function to calculate summary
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
  
  const scores = userStatuses.map(u => u.consistencyScore);
  const averageScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const cookieLickers = userStatuses.filter(u => u.isCookieLicking).length;
  
  const sortedByScore = [...userStatuses].sort((a, b) => b.consistencyScore - a.consistencyScore);
  
  return {
    totalAssignees: userStatuses.length,
    cookieLickers: cookieLickers,
    averageScore: Math.round(averageScore),
    mostActiveUser: sortedByScore[0].username,
    leastActiveUser: sortedByScore[sortedByScore.length - 1].username
  };
}

// Function to generate status bar
function generateStatusBar(score) {
  const filled = Math.round(score / 100 * 10);
  const empty = 10 - filled;
  return "[" + "▮".repeat(filled) + "▯".repeat(empty) + "]";
}

// Basic startup
chrome.runtime.onStartup.addListener(() => {
  console.log('Extension started');
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('Extension installed');
});
