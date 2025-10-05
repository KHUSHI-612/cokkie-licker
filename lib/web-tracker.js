"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeIssueFromURL = analyzeIssueFromURL;
const rest_1 = require("@octokit/rest");
const utils_1 = require("./utils");
// Initialize Octokit with optional authentication for higher rate limits
const octokit = new rest_1.Octokit({
    auth: process.env.GITHUB_TOKEN, // Optional GitHub token for higher rate limits
    request: {
        timeout: 10000, // 10 second timeout
    }
});
// Score a branch name to prioritize likely user branches (mirrors optimized tracker logic)
function getBranchScore(branchName, username) {
    let score = 0;
    const lowerBranch = branchName.toLowerCase();
    const lowerUser = username.toLowerCase();
    if (lowerBranch.includes(lowerUser))
        score += 100;
    if (lowerBranch.startsWith('feature/') || lowerBranch.startsWith('feat/'))
        score += 50;
    if (lowerBranch.startsWith('fix/') || lowerBranch.startsWith('bugfix/'))
        score += 50;
    if (lowerBranch.startsWith(`${lowerUser}/`))
        score += 80;
    if (lowerBranch.includes('issue') || lowerBranch.includes('pr-'))
        score += 30;
    if (lowerBranch.includes('add-') || lowerBranch.includes('implement-'))
        score += 25;
    if (lowerBranch.includes('release') || lowerBranch.match(/\d+\.\d+/))
        score += 10;
    if (lowerBranch.match(/202[3-5]/))
        score += 20;
    return score;
}
/**
 * Main function to analyze a GitHub issue from URL components
 */
async function analyzeIssueFromURL(owner, repo, issueNumber) {
    console.log(`Fetching issue ${owner}/${repo}#${issueNumber}`);
    // Fetch the issue
    const { data: issue } = await octokit.issues.get({
        owner,
        repo,
        issue_number: issueNumber
    });
    console.log(`Issue found: "${issue.title}" with ${issue.assignees?.length || 0} assignees`);
    // Get assignees
    const assignees = issue.assignees || [];
    if (assignees.length === 0) {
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
                owner,
                repo,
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
    for (const assignee of assignees) {
        console.log(`Analyzing user: ${assignee.login}`);
        const status = await assessWebUserStatus(owner, repo, assignee.login, issue);
        userStatuses.push(status);
    }
    // Find linked PRs
    const linkedPRs = await findLinkedPRs(owner, repo, issue);
    // Calculate summary statistics
    const summary = calculateSummary(userStatuses);
    return {
        issue: {
            number: issue.number,
            title: issue.title,
            url: issue.html_url,
            createdAt: issue.created_at,
            state: issue.state,
            assignees: assignees.map(a => a.login)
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
/**
 * Assess user status for web interface
 */
async function assessWebUserStatus(owner, repo, username, issue) {
    try {
        // Calculate baseline activity (last 90 days)
        const { baselineRate } = await calculateBaselineActivity(owner, repo, username);
        // Calculate issue-specific activity
        const { currentRate, issueCommits, lastActivityDate } = await calculateIssueActivity(owner, repo, username, issue);
        // Calculate PR duration
        const prDurationHours = calculatePRDuration(issue, lastActivityDate);
        // Calculate consistency score
        const consistencyScore = calculateConsistencyScore(baselineRate, currentRate, prDurationHours);
        // Check for cookie licking
        const isCookieLicking = prDurationHours > 168 && consistencyScore < 30;
        // Generate status bar
        const statusBar = (0, utils_1.generateStatusBar)(consistencyScore);
        // Get recent commits for this issue
        const commits = await getIssueSpecificCommits(owner, repo, username, issue, 5);
        return {
            username,
            consistencyScore,
            prDurationHours,
            baselineRate,
            currentRate,
            isCookieLicking,
            statusBar,
            lastActivity: lastActivityDate,
            lastCommitDate: lastActivityDate, // For web-tracker, use lastActivity as lastCommit
            assignmentDate: null, // Web-tracker doesn't have assignment date info
            scoreBreakdown: {
                pointsAwarded: [{ points: 100, reason: "Base consistency score for assigned developer" }],
                pointsDeducted: [{ points: 100 - consistencyScore, reason: "Score calculated using legacy algorithm" }],
                finalScore: consistencyScore
            },
            commits
        };
    }
    catch (error) {
        console.warn(`Could not assess user ${username}:`, error);
        return {
            username,
            consistencyScore: 0,
            prDurationHours: 0,
            baselineRate: 0,
            currentRate: 0,
            isCookieLicking: false,
            statusBar: (0, utils_1.generateStatusBar)(0),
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
}
/**
 * Calculate baseline activity for a user
 */
async function calculateBaselineActivity(owner, repo, username) {
    try {
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
        // Start with commits from default branch (author filter applies to default branch only)
        const { data: defaultBranchCommits } = await octokit.repos.listCommits({
            owner,
            repo,
            author: username,
            since: ninetyDaysAgo.toISOString(),
            per_page: 100
        });
        const allUserCommits = [...defaultBranchCommits];
        // Fetch additional branches and search for user commits there too
        try {
            const { data: branches } = await octokit.repos.listBranches({ owner, repo, per_page: 100 });
            const branchesToSearch = branches.filter((b) => b.name !== 'main' && b.name !== 'master' && b.name !== 'develop');
            const sorted = branchesToSearch.sort((a, b) => getBranchScore(b.name, username) - getBranchScore(a.name, username));
            const limit = Math.min(sorted.length, 20);
            for (let i = 0; i < limit; i++) {
                const branch = sorted[i];
                if (!branch)
                    continue;
                try {
                    const { data: branchCommits } = await octokit.repos.listCommits({
                        owner,
                        repo,
                        sha: branch.name,
                        since: ninetyDaysAgo.toISOString(),
                        per_page: 50
                    });
                    // Keep only commits authored/committed by the user
                    const userCommitsInBranch = branchCommits.filter((commit) => {
                        const authorLogin = commit.author?.login;
                        const authorName = commit.commit?.author?.name;
                        const committerLogin = commit.committer?.login;
                        const committerName = commit.commit?.committer?.name;
                        return (authorLogin === username ||
                            committerLogin === username ||
                            authorName === username ||
                            committerName === username ||
                            (authorName && authorName.toLowerCase().includes(username.toLowerCase())) ||
                            (committerName && committerName.toLowerCase().includes(username.toLowerCase())));
                    });
                    // Tag commits with the branch to use downstream as activity signal
                    const tagged = userCommitsInBranch.map((c) => ({ ...c, _branch: branch.name }));
                    allUserCommits.push(...tagged);
                }
                catch (_) {
                    // ignore branch-level errors to keep analysis resilient
                }
            }
        }
        catch (_) {
            // ignore branch listing errors
        }
        // Deduplicate by SHA
        const unique = allUserCommits.filter((c, idx, arr) => arr.findIndex((x) => x.sha === c.sha) === idx);
        const totalCommits = unique.length;
        const baselineRate = totalCommits / 13; // 90 days ≈ 13 weeks
        return { baselineRate, totalCommits };
    }
    catch (error) {
        console.warn(`Could not fetch baseline activity for ${username}:`, error);
        return { baselineRate: 0, totalCommits: 0 };
    }
}
/**
 * Calculate issue-specific activity
 */
async function calculateIssueActivity(owner, repo, username, issue) {
    try {
        const issueCreatedAt = new Date(issue.created_at);
        let lastActivityDate = null;
        let issueCommits = 0;
        // Prefer commits referenced on the issue timeline (covers forks/other branches)
        try {
            const { data: timeline } = await octokit.issues.listEventsForTimeline({
                owner,
                repo,
                issue_number: issue.number,
                mediaType: { previews: ['mockingbird'] }
            });
            const commitApiUrls = [];
            for (const ev of timeline) {
                const isRef = (ev?.event === 'cross-referenced' || ev?.event === 'referenced');
                const commitApiUrl = ev?.source?.commit?.url || ev?.commit_url || ev?.commit?.url;
                if (isRef && commitApiUrl) {
                    commitApiUrls.push(commitApiUrl);
                }
            }
            // Fetch commit details for up to 30 referenced commits
            const limited = commitApiUrls.slice(0, 30);
            for (const url of limited) {
                try {
                    const { data: commitData } = await octokit.request(`GET ${url}`);
                    const authorLogin = commitData?.author?.login || commitData?.commit?.author?.name;
                    if (!authorLogin)
                        continue;
                    if (authorLogin === username ||
                        (typeof authorLogin === 'string' && authorLogin.toLowerCase() === username.toLowerCase())) {
                        const commitDate = new Date(commitData.commit?.author?.date || commitData.commit?.committer?.date || new Date());
                        if (commitDate >= issueCreatedAt) {
                            issueCommits++;
                            if (!lastActivityDate || commitDate > lastActivityDate) {
                                lastActivityDate = commitDate;
                            }
                        }
                    }
                }
                catch (_) {
                    // ignore commit fetch errors
                }
            }
        }
        catch (_) {
            // ignore timeline errors
        }
        // Calculate weeks since issue creation
        const weeksSinceIssue = Math.max(1, (Date.now() - issueCreatedAt.getTime()) / (1000 * 60 * 60 * 24 * 7));
        const currentRate = issueCommits / weeksSinceIssue;
        return { currentRate, issueCommits, lastActivityDate };
    }
    catch (error) {
        console.warn(`Could not calculate issue activity for ${username}:`, error);
        return { currentRate: 0, issueCommits: 0, lastActivityDate: null };
    }
}
/**
 * Find PRs linked to an issue
 */
async function findLinkedPRs(owner, repo, issue) {
    try {
        const { data: prs } = await octokit.pulls.list({
            owner,
            repo,
            state: 'all',
            per_page: 100
        });
        const linkedPRs = [];
        const issueRegex = new RegExp(`#${issue.number}\\b`);
        for (const pr of prs) {
            // Check PR body and title for issue references
            if (issueRegex.test(pr.body || '') || issueRegex.test(pr.title || '')) {
                linkedPRs.push({
                    number: pr.number,
                    title: pr.title,
                    url: pr.html_url,
                    state: pr.state,
                    author: pr.user?.login || 'unknown'
                });
                continue;
            }
            // Check commit messages in the PR
            try {
                const { data: commits } = await octokit.pulls.listCommits({
                    owner,
                    repo,
                    pull_number: pr.number
                });
                const hasIssueReference = commits.some((commit) => issueRegex.test(commit.commit.message));
                if (hasIssueReference) {
                    linkedPRs.push({
                        number: pr.number,
                        title: pr.title,
                        url: pr.html_url,
                        state: pr.state,
                        author: pr.user?.login || 'unknown'
                    });
                }
            }
            catch (error) {
                // Skip PRs we can't access
            }
        }
        return linkedPRs;
    }
    catch (error) {
        console.warn('Could not find linked PRs:', error);
        return [];
    }
}
/**
 * Calculate PR duration in hours
 */
function calculatePRDuration(issue, lastActivityDate) {
    const now = new Date();
    const issueCreatedAt = new Date(issue.created_at);
    // Use the later of issue creation or last activity date
    const referenceDate = lastActivityDate && lastActivityDate > issueCreatedAt
        ? lastActivityDate
        : issueCreatedAt;
    const durationMs = now.getTime() - referenceDate.getTime();
    return Math.max(0, durationMs / (1000 * 60 * 60)); // Convert to hours
}
/**
 * Calculate consistency score (0-100)
 */
function calculateConsistencyScore(baselineRate, currentRate, prDurationHours) {
    let score = 100;
    // Activity penalty (max 50 points)
    if (baselineRate > 0) {
        const activityRatio = Math.min(currentRate / baselineRate, 1);
        const activityPenalty = Math.min(50, (1 - activityRatio) * 50);
        score -= activityPenalty;
    }
    else if (currentRate === 0) {
        score -= 50; // No baseline but also no current activity
    }
    // Duration penalty (5 points per day after 72 hours, max 50 points)
    const excessHours = Math.max(0, prDurationHours - 72);
    const excessDays = excessHours / 24;
    const durationPenalty = Math.min(50, excessDays * 5);
    score -= durationPenalty;
    return Math.max(0, Math.round(score));
}
/**
 * Get issue-specific commits for a user
 */
async function getIssueSpecificCommits(owner, repo, username, issue, limit = 10) {
    const commits = [];
    const issueCreatedAt = new Date(issue.created_at);
    try {
        // Prefer commits referenced on the issue timeline
        const { data: timeline } = await octokit.issues.listEventsForTimeline({
            owner,
            repo,
            issue_number: issue.number,
            mediaType: { previews: ['mockingbird'] }
        });
        const commitApiUrls = [];
        for (const ev of timeline) {
            const isRef = (ev?.event === 'cross-referenced' || ev?.event === 'referenced');
            const commitApiUrl = ev?.source?.commit?.url || ev?.commit_url || ev?.commit?.url;
            if (isRef && commitApiUrl)
                commitApiUrls.push(commitApiUrl);
        }
        const limited = commitApiUrls.slice(0, 30);
        for (const url of limited) {
            try {
                const { data: commitData } = await octokit.request(`GET ${url}`);
                const authorLogin = commitData?.author?.login || commitData?.commit?.author?.name;
                if (!authorLogin)
                    continue;
                if (authorLogin === username ||
                    (typeof authorLogin === 'string' && authorLogin.toLowerCase() === username.toLowerCase())) {
                    const dateStr = commitData.commit?.author?.date || commitData.commit?.committer?.date || new Date().toISOString();
                    const dt = new Date(dateStr);
                    if (dt >= issueCreatedAt) {
                        // Avoid duplicates
                        if (!commits.find(c => c.sha === commitData.sha)) {
                            commits.push({
                                sha: commitData.sha,
                                message: commitData.commit?.message || '',
                                date: dateStr,
                                url: commitData.html_url
                            });
                        }
                    }
                }
            }
            catch (_) {
                // ignore errors fetching individual commit
            }
        }
        // Sort by date (newest first) and limit results
        return commits
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, limit);
    }
    catch (error) {
        console.warn('Error fetching issue-specific commits:', error);
        return [];
    }
}
/**
 * Calculate summary statistics
 */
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
//# sourceMappingURL=web-tracker.js.map