"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assessUserStatus = assessUserStatus;
exports.generateStatusBar = generateStatusBar;
exports.postStatusUpdate = postStatusUpdate;
exports.generateTimelineComment = generateTimelineComment;
/**
 * Assesses the status of a user based on their commit activity and time elapsed
 */
async function assessUserStatus(context, username, issue) {
    try {
        context.log.info(`Assessing status for user: ${username} on issue #${issue.number}`);
        // Calculate baseline activity (last 90 days)
        const { baselineRate, totalCommits } = await calculateBaselineActivity(context, username);
        context.log.info(`Baseline rate for ${username}: ${baselineRate} commits/week (${totalCommits} total commits)`);
        // Calculate issue-specific activity
        const { currentRate, issueCommits, lastActivityDate } = await calculateIssueActivity(context, username, issue);
        context.log.info(`Current rate for ${username}: ${currentRate} commits/week (${issueCommits} issue commits)`);
        // Calculate PR duration
        const prDurationHours = await calculatePRDuration(context, username, issue, lastActivityDate);
        context.log.info(`PR duration for ${username}: ${prDurationHours} hours`);
        // Calculate consistency score
        const consistencyScore = calculateConsistencyScore(baselineRate, currentRate, prDurationHours);
        context.log.info(`Consistency score for ${username}: ${consistencyScore}`);
        // Check for cookie licking
        const isCookieLicking = prDurationHours > 168 && consistencyScore < 30; // 7 days and low score
        // Generate status bar
        const statusBar = generateStatusBar(consistencyScore);
        return {
            username,
            consistencyScore,
            prDurationHours,
            baselineRate,
            currentRate,
            isCookieLicking,
            statusBar,
            lastActivity: lastActivityDate
        };
    }
    catch (error) {
        context.log.error(`Error assessing user status for ${username}: ` + String(error));
        // Return default status in case of error
        return {
            username,
            consistencyScore: 0,
            prDurationHours: 0,
            baselineRate: 0,
            currentRate: 0,
            isCookieLicking: false,
            statusBar: generateStatusBar(0),
            lastActivity: null
        };
    }
}
/**
 * Calculates baseline commit activity for the last 90 days
 */
async function calculateBaselineActivity(context, username) {
    try {
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
        // Search for commits by the user in the repository
        const { data: commits } = await context.octokit.repos.listCommits({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            author: username,
            since: ninetyDaysAgo.toISOString(),
            per_page: 100
        });
        const totalCommits = commits.length;
        const baselineRate = totalCommits / 13; // 90 days ≈ 13 weeks
        return { baselineRate, totalCommits };
    }
    catch (error) {
        context.log.warn(`Could not fetch baseline activity for ${username}: ` + String(error));
        return { baselineRate: 0, totalCommits: 0 };
    }
}
/**
 * Calculates issue-specific commit activity
 */
async function calculateIssueActivity(context, username, issue) {
    try {
        const issueCreatedAt = new Date(issue.created_at);
        let lastActivityDate = null;
        let issueCommits = 0;
        // Find PRs linked to this issue
        const linkedPRs = await findLinkedPRs(context, issue);
        for (const pr of linkedPRs) {
            // Get commits from this PR by the specific user
            const { data: prCommits } = await context.octokit.pulls.listCommits({
                owner: context.payload.repository.owner.login,
                repo: context.payload.repository.name,
                pull_number: pr.number
            });
            const userCommits = prCommits.filter((commit) => commit.author?.login === username || commit.commit.author?.name === username);
            for (const commit of userCommits) {
                const commitDate = new Date(commit.commit.author?.date || commit.commit.committer?.date || new Date());
                if (commitDate >= issueCreatedAt) {
                    issueCommits++;
                    if (!lastActivityDate || commitDate > lastActivityDate) {
                        lastActivityDate = commitDate;
                    }
                }
            }
        }
        // Also check for direct commits mentioning the issue
        const { data: allCommits } = await context.octokit.repos.listCommits({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            author: username,
            since: issueCreatedAt.toISOString(),
            per_page: 100
        });
        for (const commit of allCommits) {
            const commitMessage = commit.commit.message;
            const issueRegex = new RegExp(`#${issue.number}\\b`);
            if (issueRegex.test(commitMessage)) {
                const commitDate = new Date(commit.commit.author?.date || commit.commit.committer?.date || new Date());
                issueCommits++;
                if (!lastActivityDate || commitDate > lastActivityDate) {
                    lastActivityDate = commitDate;
                }
            }
        }
        // Calculate weeks since assignment or issue creation
        const assignedDate = findUserAssignmentDate(issue, username) || issueCreatedAt;
        const weeksSinceAssignment = Math.max(1, (Date.now() - assignedDate.getTime()) / (1000 * 60 * 60 * 24 * 7));
        const currentRate = issueCommits / weeksSinceAssignment;
        return { currentRate, issueCommits, lastActivityDate };
    }
    catch (error) {
        context.log.warn(`Could not calculate issue activity for ${username}: ` + String(error));
        return { currentRate: 0, issueCommits: 0, lastActivityDate: null };
    }
}
/**
 * Finds when a user was assigned to an issue
 */
function findUserAssignmentDate(issue, username) {
    // For simplicity, we'll use the issue created date
    // In a real implementation, you'd check the issue timeline events
    return new Date(issue.created_at);
}
/**
 * Finds PRs linked to an issue
 */
async function findLinkedPRs(context, issue) {
    try {
        // Search for PRs that reference this issue
        const { data: prs } = await context.octokit.pulls.list({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            state: 'all',
            per_page: 100
        });
        const linkedPRs = [];
        const issueRegex = new RegExp(`#${issue.number}\\b`);
        for (const pr of prs) {
            // Check PR body and title for issue references
            if (issueRegex.test(pr.body || '') || issueRegex.test(pr.title || '')) {
                linkedPRs.push(pr);
                continue;
            }
            // Check commit messages in the PR
            try {
                const { data: commits } = await context.octokit.pulls.listCommits({
                    owner: context.payload.repository.owner.login,
                    repo: context.payload.repository.name,
                    pull_number: pr.number
                });
                const hasIssueReference = commits.some((commit) => issueRegex.test(commit.commit.message));
                if (hasIssueReference) {
                    linkedPRs.push(pr);
                }
            }
            catch (error) {
                context.log.warn(`Could not check commits for PR #${pr.number}`);
            }
        }
        return linkedPRs;
    }
    catch (error) {
        context.log.warn('Could not find linked PRs: ' + String(error));
        return [];
    }
}
/**
 * Calculates PR duration in hours
 */
async function calculatePRDuration(context, username, issue, lastActivityDate) {
    try {
        const now = new Date();
        const assignmentDate = findUserAssignmentDate(issue, username) || new Date(issue.created_at);
        // Use the later of assignment date or last activity date
        const referenceDate = lastActivityDate && lastActivityDate > assignmentDate
            ? lastActivityDate
            : assignmentDate;
        const durationMs = now.getTime() - referenceDate.getTime();
        return Math.max(0, durationMs / (1000 * 60 * 60)); // Convert to hours
    }
    catch (error) {
        context.log.warn('Could not calculate PR duration: ' + String(error));
        return 0;
    }
}
/**
 * Calculates consistency score (0-100)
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
 * Generates a visual status bar from a score (0-100)
 */
function generateStatusBar(score) {
    const segments = 10;
    const filledSegments = Math.round((score / 100) * segments);
    const emptySegments = segments - filledSegments;
    const filled = '▮'.repeat(filledSegments);
    const empty = '▯'.repeat(emptySegments);
    return `[${filled}${empty}]`;
}
/**
 * Posts a status update comment to the issue
 */
async function postStatusUpdate(context, usernames, issue) {
    try {
        const targetIssue = issue || context.payload.issue;
        if (!targetIssue) {
            context.log.warn('No issue found for status update');
            return;
        }
        context.log.info(`Posting status update for ${usernames.length} users on issue #${targetIssue.number}`);
        const userStatuses = [];
        // Assess each user
        for (const username of usernames) {
            const status = await assessUserStatus(context, username, targetIssue);
            userStatuses.push(status);
        }
        // Generate comment
        const comment = generateStatusComment(userStatuses);
        // Post the comment
        await context.octokit.issues.createComment({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            issue_number: targetIssue.number,
            body: comment
        });
        context.log.info('Status update posted successfully');
    }
    catch (error) {
        context.log.error('Error posting status update: ' + String(error));
    }
}
/**
 * Generates the status comment markdown
 */
function generateStatusComment(userStatuses) {
    const botName = "cookie-licker-detector";
    let comment = "## 🍪 Cookie Licker Detector - Status Update\n\n";
    if (userStatuses.length === 0) {
        return comment + "*No assigned users to monitor.*";
    }
    // Add status for each user
    comment += "### Assigned Users Status\n\n";
    for (const status of userStatuses) {
        const durationDays = Math.round(status.prDurationHours / 24 * 10) / 10;
        const cookieEmoji = status.isCookieLicking ? " 🍪🚨" : "";
        comment += `**@${status.username}** ${cookieEmoji}\n`;
        comment += `- Status: ${status.statusBar} (${status.consistencyScore}/100)\n`;
        comment += `- Duration: ${durationDays} days since assignment/last activity\n`;
        comment += `- Activity: ${status.currentRate.toFixed(2)} commits/week (baseline: ${status.baselineRate.toFixed(2)})\n`;
        if (status.isCookieLicking) {
            comment += `- ⚠️ **Cookie Licking Detected!** Low activity (${status.consistencyScore}/100) for ${durationDays} days\n`;
        }
        comment += "\n";
    }
    // Summary
    const cookieLickers = userStatuses.filter(s => s.isCookieLicking);
    if (cookieLickers.length > 0) {
        comment += "### 🚨 Summary\n";
        comment += `**${cookieLickers.length}** user(s) detected with potential cookie licking behavior:\n`;
        for (const licker of cookieLickers) {
            comment += `- @${licker.username}\n`;
        }
        comment += "\n";
    }
    else {
        comment += "### ✅ Summary\n";
        comment += "All assigned users are showing healthy activity levels.\n\n";
    }
    // Timeline prompt
    comment += "---\n";
    comment += `💡 *To view a detailed timeline for any user, comment: \`@${botName} timeline @username\`*\n`;
    return comment;
}
/**
 * Generates and posts a timeline comment for a specific user
 */
async function generateTimelineComment(context, targetUsername, issue) {
    try {
        const targetIssue = issue || context.payload.issue;
        if (!targetIssue) {
            context.log.warn('No issue found for timeline generation');
            return;
        }
        context.log.info(`Generating timeline for user: ${targetUsername} on issue #${targetIssue.number}`);
        // Get the last 10 issue-specific commits
        const commits = await getIssueSpecificCommits(context, targetUsername, targetIssue, 10);
        // Generate timeline comment
        let comment = `## 📅 Timeline for @${targetUsername} - Issue #${targetIssue.number}\n\n`;
        if (commits.length === 0) {
            comment += "*No issue-specific commits found for this user.*\n\n";
            comment += "This could mean:\n";
            comment += "- The user hasn't started working on this issue yet\n";
            comment += "- Commits don't reference this issue number\n";
            comment += "- Work is being done on a branch not yet pushed\n";
        }
        else {
            comment += `Found **${commits.length}** recent commits related to this issue:\n\n`;
            for (let i = 0; i < commits.length; i++) {
                const commit = commits[i];
                if (commit) {
                    const date = new Date(commit.date);
                    const timeAgo = getTimeAgo(date);
                    comment += `${i + 1}. **${timeAgo}** - [${commit.sha.substring(0, 7)}](${commit.url})\n`;
                    comment += `   *${commit.message.split('\n')[0]}*\n\n`;
                }
            }
        }
        // Add some analysis
        if (commits.length > 0) {
            const firstCommit = commits[commits.length - 1];
            const lastCommit = commits[0];
            if (firstCommit && lastCommit) {
                const daysBetween = Math.round((new Date(lastCommit.date).getTime() - new Date(firstCommit.date).getTime()) / (1000 * 60 * 60 * 24));
                comment += "### 📊 Analysis\n";
                comment += `- **First commit**: ${getTimeAgo(new Date(firstCommit.date))}\n`;
                comment += `- **Latest commit**: ${getTimeAgo(new Date(lastCommit.date))}\n`;
                comment += `- **Development period**: ${daysBetween} days\n`;
                comment += `- **Commit frequency**: ${commits.length} commits over ${daysBetween || 1} days\n`;
            }
        }
        // Post the comment
        await context.octokit.issues.createComment({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            issue_number: targetIssue.number,
            body: comment
        });
        context.log.info('Timeline comment posted successfully');
    }
    catch (error) {
        context.log.error('Error generating timeline comment: ' + String(error));
        // Post error message
        await context.octokit.issues.createComment({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            issue_number: issue?.number || context.payload.issue?.number,
            body: `❌ Sorry, I couldn't generate a timeline for @${targetUsername}. There might be an issue accessing the commit history.`
        });
    }
}
/**
 * Gets issue-specific commits for a user
 */
async function getIssueSpecificCommits(context, username, issue, limit = 10) {
    const commits = [];
    const issueCreatedAt = new Date(issue.created_at);
    try {
        // Get commits from linked PRs
        const linkedPRs = await findLinkedPRs(context, issue);
        for (const pr of linkedPRs) {
            const { data: prCommits } = await context.octokit.pulls.listCommits({
                owner: context.payload.repository.owner.login,
                repo: context.payload.repository.name,
                pull_number: pr.number
            });
            for (const commit of prCommits) {
                if ((commit.author?.login === username || commit.commit.author?.name === username) &&
                    new Date(commit.commit.author?.date || commit.commit.committer?.date || new Date()) >= issueCreatedAt) {
                    commits.push({
                        sha: commit.sha,
                        message: commit.commit.message,
                        date: commit.commit.author?.date || commit.commit.committer?.date || new Date().toISOString(),
                        url: commit.html_url
                    });
                }
            }
        }
        // Also get direct commits mentioning the issue
        const { data: allCommits } = await context.octokit.repos.listCommits({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            author: username,
            since: issueCreatedAt.toISOString(),
            per_page: 50
        });
        const issueRegex = new RegExp(`#${issue.number}\\b`);
        for (const commit of allCommits) {
            if (issueRegex.test(commit.commit.message)) {
                // Avoid duplicates
                if (!commits.find(c => c.sha === commit.sha)) {
                    commits.push({
                        sha: commit.sha,
                        message: commit.commit.message,
                        date: commit.commit.author?.date || commit.commit.committer?.date || new Date().toISOString(),
                        url: commit.html_url
                    });
                }
            }
        }
        // Sort by date (newest first) and limit results
        return commits
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, limit);
    }
    catch (error) {
        context.log.warn('Error fetching issue-specific commits: ' + String(error));
        return [];
    }
}
/**
 * Utility function to format time ago
 */
function getTimeAgo(date) {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.round(diffMs / (1000 * 60));
    const diffHours = Math.round(diffMs / (1000 * 60 * 60));
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (diffMins < 60) {
        return `${diffMins} minutes ago`;
    }
    else if (diffHours < 24) {
        return `${diffHours} hours ago`;
    }
    else if (diffDays === 1) {
        return "1 day ago";
    }
    else {
        return `${diffDays} days ago`;
    }
}
//# sourceMappingURL=tracker.js.map