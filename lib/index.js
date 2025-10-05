"use strict";
const tracker_1 = require("./tracker");
/**
 * Find issues linked to a pull request by checking the PR body and commits
 */
async function findLinkedIssues(context, pr) {
    const issues = [];
    try {
        // Check PR body for issue references
        const issueRegex = /#(\d+)/g;
        let match;
        while ((match = issueRegex.exec(pr.body || "")) !== null) {
            if (match[1]) {
                const issueNumber = parseInt(match[1]);
                try {
                    const { data: issue } = await context.octokit.issues.get({
                        owner: context.payload.repository.owner.login,
                        repo: context.payload.repository.name,
                        issue_number: issueNumber
                    });
                    issues.push(issue);
                }
                catch (error) {
                    context.log.warn(`Issue #${issueNumber} not found or not accessible`);
                }
            }
        }
        // Also check commit messages for issue references
        const { data: commits } = await context.octokit.pulls.listCommits({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            pull_number: pr.number
        });
        for (const commit of commits) {
            const commitMessage = commit.commit.message;
            let commitMatch;
            while ((commitMatch = issueRegex.exec(commitMessage)) !== null) {
                if (commitMatch[1]) {
                    const issueNumber = parseInt(commitMatch[1]);
                    // Check if we already have this issue
                    if (!issues.find(issue => issue.number === issueNumber)) {
                        try {
                            const { data: issue } = await context.octokit.issues.get({
                                owner: context.payload.repository.owner.login,
                                repo: context.payload.repository.name,
                                issue_number: issueNumber
                            });
                            issues.push(issue);
                        }
                        catch (error) {
                            context.log.warn(`Issue #${issueNumber} not found in commit message`);
                        }
                    }
                }
            }
        }
    }
    catch (error) {
        context.log.error("Error finding linked issues:", error);
    }
    return issues;
}
module.exports = (app) => {
    app.log.info("Cookie Licker Detector bot is running!");
    // Handle when issues are assigned
    app.on("issues.assigned", async (context) => {
        app.log.info("Issue assigned event received");
        try {
            const issue = context.payload.issue;
            const assignee = context.payload.assignee;
            if (!assignee) {
                app.log.warn("No assignee found in the event");
                return;
            }
            app.log.info(`Issue #${issue.number} assigned to ${assignee.login}`);
            // Get all current assignees for the issue
            const assignees = issue.assignees || [];
            await (0, tracker_1.postStatusUpdate)(context, assignees.map((a) => a.login));
        }
        catch (error) {
            app.log.error("Error handling issue assignment: " + String(error));
        }
    });
    // Handle when pull requests are opened or synchronized
    app.on(["pull_request.opened", "pull_request.synchronize"], async (context) => {
        app.log.info(`Pull request ${context.payload.action} event received`);
        try {
            const pr = context.payload.pull_request;
            // Find related issues by checking if PR is linked to any issues
            const linkedIssues = await findLinkedIssues(context, pr);
            for (const issue of linkedIssues) {
                if (issue.assignees && issue.assignees.length > 0) {
                    app.log.info(`Updating status for issue #${issue.number} linked to PR #${pr.number}`);
                    await (0, tracker_1.postStatusUpdate)(context, issue.assignees.map((a) => a.login), issue);
                }
            }
        }
        catch (error) {
            app.log.error("Error handling pull request event: " + String(error));
        }
    });
    // Handle timeline command in issue comments
    app.on("issue_comment.created", async (context) => {
        const comment = context.payload.comment;
        const issue = context.payload.issue;
        app.log.info(`Comment created on issue #${issue.number}`);
        try {
            // Check if the comment contains a timeline command
            // Pattern: @botname timeline @username
            const botName = "cookie-licker-detector";
            const timelineRegex = new RegExp(`@${botName}\\s+timeline\\s+@([a-zA-Z0-9-]+)`, 'i');
            const match = comment.body.match(timelineRegex);
            if (match && match[1]) {
                const targetUsername = match[1];
                app.log.info(`Timeline requested for user: ${targetUsername}`);
                // Verify the target user is assigned to the issue
                const assignees = issue.assignees || [];
                const isAssigned = assignees.some(assignee => assignee.login === targetUsername);
                if (isAssigned) {
                    await (0, tracker_1.generateTimelineComment)(context, targetUsername, issue);
                }
                else {
                    await context.octokit.issues.createComment({
                        owner: context.payload.repository.owner.login,
                        repo: context.payload.repository.name,
                        issue_number: issue.number,
                        body: `⚠️ User @${targetUsername} is not assigned to this issue.`
                    });
                }
            }
        }
        catch (error) {
            app.log.error("Error handling issue comment: " + String(error));
        }
    });
};
//# sourceMappingURL=index.js.map