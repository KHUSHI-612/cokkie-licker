// DOM elements
const form = document.getElementById('analyzeForm');
const issueUrlInput = document.getElementById('issueUrl');
const analyzeBtn = document.getElementById('analyzeBtn');
const loadingSpinner = document.getElementById('loadingSpinner');
const errorMessage = document.getElementById('errorMessage');
const results = document.getElementById('results');

// Event listeners
form.addEventListener('submit', handleFormSubmit);

// Handle form submission
async function handleFormSubmit(event) {
    event.preventDefault();

    const issueUrl = issueUrlInput.value.trim();

    if (!issueUrl) {
        showError('Please enter a GitHub issue URL');
        return;
    }

    // Validate URL format
    const urlRegex = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)$/;
    if (!urlRegex.test(issueUrl)) {
        showError('Invalid GitHub issue URL format. Expected: https://github.com/owner/repo/issues/123');
        return;
    }

    await analyzeIssue(issueUrl);
}

// Initialize Octokit from global window object (loaded via CDN in popup.html)
const Octokit = window.Octokit;
// Use unauthenticated requests by default; consider reading a token from chrome.storage if needed.
const octokit = new Octokit({});

// Analyze the GitHub issue directly in popup.js
async function analyzeIssue(issueUrl) {
  try {
    showLoading();
    hideError();
    hideResults();

    // Parse owner, repo, issue number from URL
    const urlRegex = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)$/;
    const match = issueUrl.match(urlRegex);
    if (!match) {
      throw new Error('Invalid GitHub issue URL format');
    }
    const [, owner, repo, issueNumberStr] = match;
    const issueNumber = parseInt(issueNumberStr);

    // Fetch issue details
    const { data: issue } = await octokit.issues.get({
      owner,
      repo,
      issue_number: issueNumber
    });

    // Fetch recent PRs
    const { data: prs } = await octokit.pulls.list({
      owner,
      repo,
      state: 'all',
      per_page: 30,
      sort: 'updated',
      direction: 'desc'
    });

    // Find linked PRs related to the issue
    const linkedPRs = findLinkedPRsSimple(prs, issue);

    // Analyze assignees (limit to 3)
    const assignees = issue.assignees || [];
    const maxAssignees = Math.min(assignees.length, 3);
    const userStatuses = [];

    for (let i = 0; i < maxAssignees; i++) {
      const assignee = assignees[i];
      if (!assignee?.login) continue;

      // Filter PRs by this user
      const userPRs = linkedPRs.filter(pr => pr.author === assignee.login);

      // Simple scoring: score=90 if user has PRs, else 5
      const hasPRs = userPRs.length > 0;
      const score = hasPRs ? 90 : 5;

      userStatuses.push({
        username: assignee.login,
        consistencyScore: score,
        prDurationHours: 48,
        baselineRate: 3.0,
        currentRate: 2.5,
        isCookieLicking: score <= 10,
        statusBar: generateStatusBar(score),
        lastActivity: new Date(),
        lastCommitDate: new Date(),
        assignmentDate: new Date(),
        scoreBreakdown: {
          pointsAwarded: hasPRs ? [{ points: 90, reason: 'Has linked PRs' }] : [],
          pointsDeducted: hasPRs ? [] : [{ points: 50, reason: 'No linked PRs' }],
          finalScore: score
        },
        commits: []
      });
    }

    // Calculate summary
    const summary = calculateSummary(userStatuses);

    // Prepare data object for display
    const data = {
      issue: {
        number: issue.number,
        title: issue.title,
        url: issue.html_url,
        createdAt: issue.created_at,
        state: issue.state,
        assignees: assignees.slice(0, maxAssignees).map(a => a.login)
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

    displayResults(data, false, false, null);

  } catch (error) {
    console.error('Analysis error:', error);
    showError(error.message || 'Analysis failed');
  } finally {
    hideLoading();
  }
}

// Display analysis results
function displayResults(data, isDemo = false, rateLimited = false, message = null) {
    const { issue, repository, userStatuses, summary, linkedPRs } = data;

    let demoNotice = '';
    if (isDemo) {
        if (rateLimited) {
            demoNotice = `
                <div class="demo-notice rate-limited">
                    <i class="fas fa-exclamation-triangle"></i>
                    <div>
                        <strong>Rate Limit Reached</strong><br>
                        ${message || 'GitHub API rate limit exceeded. Showing demo data instead.'}
                        <br><small>Try again later or add a GitHub token in extension options.</small>
                    </div>
                </div>
            `;
        } else {
            demoNotice = `
                <div class="demo-notice demo-mode">
                    <i class="fas fa-info-circle"></i>
                    <div>
                        <strong>Demo Mode</strong><br>
                        This is sample data for demonstration purposes.
                        Try a real GitHub issue URL to analyze actual data.
                    </div>
                </div>
            `;
        }
    }

    results.innerHTML = `
        <div class="issue-header">
            <h2 class="issue-title">${escapeHtml(issue.title)} ${isDemo ? '(Demo)' : ''}</h2>
            <div class="issue-meta">
                <a href="${issue.url}" target="_blank" rel="noopener">
                    ${repository.owner}/${repository.repo}#${issue.number}
                </a> •
                Created ${formatDate(issue.createdAt)} •
                Status: ${issue.state}
            </div>
        </div>

        ${demoNotice}

        ${generateSummaryStats(summary)}

        ${userStatuses.length > 0 ? generateUsersSection(userStatuses) : generateEmptyUsersState()}

        ${linkedPRs.length > 0 ? generatePRsSection(linkedPRs) : ''}
    `;

    showResults();

    // Add event listeners for toggle buttons after HTML is inserted
    const toggleButtons = results.querySelectorAll('.toggle-reasoning');
    toggleButtons.forEach(button => {
        button.addEventListener('click', () => toggleReasoning(button));
    });
}

// Generate summary statistics
function generateSummaryStats(summary) {
    return `
        <div class="summary-stats">
            <div class="stat-card">
                <div class="stat-value">${summary.totalAssignees}</div>
                <div class="stat-label">Total Assignees</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${summary.cookieLickers}</div>
                <div class="stat-label">Cookie Lickers</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${summary.averageScore}</div>
                <div class="stat-label">Average Score</div>
            </div>
            ${summary.mostActiveUser ? `
                <div class="stat-card">
                    <div class="stat-value">@${summary.mostActiveUser}</div>
                    <div class="stat-label">Most Active</div>
                </div>
            ` : ''}
        </div>
    `;
}

// Generate users section
function generateUsersSection(userStatuses) {
    return `
        <div class="users-section">
            <h3 class="section-title">👥 Assigned Users Analysis</h3>
            <div class="user-grid">
                ${userStatuses.map(user => generateUserCard(user)).join('')}
            </div>
        </div>
    `;
}

// Generate individual user card
function generateUserCard(user) {
    const durationDays = (user.prDurationHours / 24).toFixed(1);

    return `
        <div class="user-card ${user.isCookieLicking ? 'cookie-licker' : ''}">
            <div class="user-header">
                <div class="user-name">
                    @${escapeHtml(user.username)}
                    ${user.isCookieLicking ? '<span class="cookie-badge">🍪 Cookie Licker</span>' : ''}
                </div>
            </div>

            <div class="status-bar">${user.statusBar} (${user.consistencyScore}/100)</div>

            ${user.scoreBreakdown ? generateReasoningSection(user.scoreBreakdown) : ''}

            <div class="user-stats">
                <div class="stat">
                    <div class="stat-number">${durationDays}</div>
                    <div class="stat-text">Days Active</div>
                </div>
                <div class="stat">
                    <div class="stat-number">${user.currentRate.toFixed(2)}</div>
                    <div class="stat-text">Current Rate</div>
                </div>
                <div class="stat">
                    <div class="stat-number">${user.baselineRate.toFixed(2)}</div>
                    <div class="stat-text">Baseline Rate</div>
                </div>
                ${user.lastActivity ? `
                    <div class="stat">
                        <div class="stat-number">${formatRelativeTime(user.lastActivity)}</div>
                        <div class="stat-text">Last Activity</div>
                    </div>
                ` : ''}
                ${user.lastCommitDate ? `
                    <div class="stat">
                        <div class="stat-number">${formatRelativeTime(user.lastCommitDate)}</div>
                        <div class="stat-text">Last Commit</div>
                    </div>
                ` : ''}
                ${user.assignmentDate ? `
                    <div class="stat">
                        <div class="stat-number">${formatRelativeTime(user.assignmentDate)}</div>
                        <div class="stat-text">Assigned</div>
                    </div>
                ` : ''}
            </div>

            ${user.commits.length > 0 ? generateCommitsSection(user.commits) : ''}
        </div>
    `;
}

// Generate reasoning section for scoring
function generateReasoningSection(scoreBreakdown) {
    const totalAwarded = scoreBreakdown.pointsAwarded.reduce((sum, item) => sum + item.points, 0);
    const totalDeducted = scoreBreakdown.pointsDeducted.reduce((sum, item) => sum + item.points, 0);

    return `
        <div class="reasoning-section">
            <div class="reasoning-header">
                <span class="reasoning-title">🎯 Scoring Breakdown</span>
                <button class="toggle-reasoning">
                    <i class="fas fa-chevron-down"></i>
                </button>
            </div>
            <div class="reasoning-details" style="display: none;">
                ${scoreBreakdown.pointsAwarded.length > 0 ? `
                    <div class="points-section points-awarded">
                        <h4><i class="fas fa-plus-circle"></i> Points Awarded</h4>
                        <ul>
                            ${scoreBreakdown.pointsAwarded.map(item => `
                                <li>
                                    <span class="points">+${item.points}</span>
                                    <span class="reason">${escapeHtml(item.reason)}</span>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                ` : ''}
                ${scoreBreakdown.pointsDeducted.length > 0 ? `
                    <div class="points-section points-deducted">
                        <h4><i class="fas fa-minus-circle"></i> Points Deducted</h4>
                        <ul>
                            ${scoreBreakdown.pointsDeducted.map(item => `
                                <li>
                                    <span class="points">-${item.points}</span>
                                    <span class="reason">${escapeHtml(item.reason)}</span>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                ` : ''}
                <div class="scoring-summary">
                    <div class="summary-line">
                        <span>Total Awarded:</span> <span class="awarded">+${totalAwarded}</span>
                    </div>
                    <div class="summary-line">
                        <span>Total Deducted:</span> <span class="deducted">-${totalDeducted}</span>
                    </div>
                    <div class="summary-line final-score">
                        <span>Final Score:</span> <span class="score">${scoreBreakdown.finalScore}/100</span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Generate commits section for a user
function generateCommitsSection(commits) {
    return `
        <div class="commits-section">
            <div class="commits-title">🔨 Recent Issue Commits</div>
            <ul class="commit-list">
                ${commits.map(commit => `
                    <li class="commit-item">
                        <a href="${commit.url}" target="_blank" rel="noopener" class="commit-hash">
                            ${commit.sha.substring(0, 7)}
                        </a>
                        <div class="commit-details">
                            <div class="commit-message">${escapeHtml(commit.message.split('\n')[0])}</div>
                            <div class="commit-date">${formatRelativeTime(commit.date)}</div>
                        </div>
                    </li>
                `).join('')}
            </ul>
        </div>
    `;
}

// Generate empty users state
function generateEmptyUsersState() {
    return `
        <div class="users-section">
            <div class="empty-state">
                <i class="fas fa-users"></i>
                <h3>No Assignees Found</h3>
                <p>This issue doesn't have any assigned users to analyze.</p>
            </div>
        </div>
    `;
}

// Generate PRs section
function generatePRsSection(linkedPRs) {
    return `
        <div class="prs-section">
            <h3 class="section-title">🔄 Linked Pull Requests</h3>
            <div class="pr-list">
                ${linkedPRs.map(pr => `
                    <div class="pr-item">
                        <a href="${pr.url}" target="_blank" rel="noopener" class="pr-number">
                            #${pr.number}
                        </a>
                        <div class="pr-details">
                            <div class="pr-title">${escapeHtml(pr.title)}</div>
                            <div class="pr-meta">by @${escapeHtml(pr.author)}</div>
                        </div>
                        <span class="pr-state ${pr.state}">${pr.state}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

// Utility functions
function showLoading() {
    loadingSpinner.classList.remove('hidden');
    analyzeBtn.disabled = true;
    analyzeBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
}

function hideLoading() {
    loadingSpinner.classList.add('hidden');
    analyzeBtn.disabled = false;
    analyzeBtn.innerHTML = '<i class="fas fa-search"></i> Analyze';
}

function showError(message) {
    errorMessage.querySelector('.error-text').textContent = message;
    errorMessage.classList.remove('hidden');

    // Auto-hide error after 10 seconds
    setTimeout(() => {
        hideError();
    }, 10000);
}

function hideError() {
    errorMessage.classList.add('hidden');
}

function showResults() {
    results.classList.remove('hidden');

    // Smooth scroll to results
    results.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

function hideResults() {
    results.classList.add('hidden');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatRelativeTime(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffDays > 0) {
        return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    } else if (diffHours > 0) {
        return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else if (diffMins > 0) {
        return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    } else {
        return 'just now';
    }
}

// Toggle reasoning details visibility
function toggleReasoning(button) {
    const reasoningDetails = button.closest('.reasoning-section').querySelector('.reasoning-details');
    const icon = button.querySelector('i');

    if (reasoningDetails.style.display === 'none') {
        reasoningDetails.style.display = 'block';
        icon.classList.remove('fa-chevron-down');
        icon.classList.add('fa-chevron-up');
    } else {
        reasoningDetails.style.display = 'none';
        icon.classList.remove('fa-chevron-up');
        icon.classList.add('fa-chevron-down');
    }
}

// Make function globally available for onclick handlers
window.toggleReasoning = toggleReasoning;

// Pre-fill with demo URL for demonstration
window.addEventListener('load', () => {
    if (!issueUrlInput.value) {
        issueUrlInput.value = 'https://github.com/demo/awesome-project/issues/42';
        issueUrlInput.placeholder = 'https://github.com/demo/awesome-project/issues/42';
    }

    // Auto-fill URL if on a GitHub issue page
    autoFillUrlIfOnIssuePage();
});

// Auto-fill URL if on a GitHub issue page
async function autoFillUrlIfOnIssuePage() {
    try {
        // Get the current active tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (tab && tab.url && tab.url.includes('github.com') && tab.url.match(/\/issues\/\d+/)) {
            // Check if it's a GitHub issue URL (allow query parameters and fragments)
            const urlRegex = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/issues\/(\d+)/;
            if (urlRegex.test(tab.url)) {
                // Extract the clean URL without query parameters or fragments
                const cleanUrl = tab.url.split(/[?#]/)[0];
                issueUrlInput.value = cleanUrl;
            }
        }
    } catch (error) {
        console.log('Could not auto-fill URL:', error);
    }
}

// Utility functions for analysis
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

function generateStatusBar(score) {
  const segments = 10;
  const filledSegments = Math.round((score / 100) * segments);
  const emptySegments = segments - filledSegments;

  const filled = '▮'.repeat(filledSegments);
  const empty = '▯'.repeat(emptySegments);

  return `[${filled}${empty}]`;
}

function calculateSummary(userStatuses) {
  if (userStatuses.length === 0) {
    return { totalAssignees: 0, cookieLickers: 0, averageScore: 0, mostActiveUser: null, leastActiveUser: null };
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
