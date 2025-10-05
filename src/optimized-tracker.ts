import { RateLimitHandler } from './rate-limit-handler';
import { WebUserStatus, IssueAnalysis, ScoreBreakdown } from './web-tracker';
import { generateStatusBar } from './utils';

const rateLimitHandler = new RateLimitHandler();

/**
 * Optimized analysis that minimizes API calls
 */
export async function analyzeIssueOptimized(
  owner: string,
  repo: string,
  issueNumber: number
): Promise<IssueAnalysis> {
  console.log(`Starting optimized analysis for ${owner}/${repo}#${issueNumber}`);

  // Step 1: Get the issue (1 API call)
  const { data: issue } = await rateLimitHandler.getIssue(owner, repo, issueNumber);
  console.log(`Issue found: "${issue.title}" with ${issue.assignees?.length || 0} assignees`);

  const assignees = issue.assignees || [];
  
  if (assignees.length === 0) {
    return createEmptyAnalysis(issue, owner, repo);
  }

  // Step 2: Get some recent PRs first (1 API call, limited results)
  let linkedPRs = [];
  try {
    const { data: prs } = await rateLimitHandler.getPulls(owner, repo, 20); // Only get 20 most recent PRs
    linkedPRs = findLinkedPRsSimple(prs, issue);
  } catch (error) {
    console.warn('Could not fetch PRs:', error);
    linkedPRs = [];
  }

  // Step 3: Get recent commits for all assignees in one go (1 API call per assignee, max 3)
  const userStatuses = [];
  const maxAssigneesToAnalyze = Math.min(assignees.length, 3); // Limit to 3 assignees to conserve API calls

  for (let i = 0; i < maxAssigneesToAnalyze; i++) {
    const assignee = assignees[i];
    if (!assignee?.login) continue;

    console.log(`Analyzing user: ${assignee.login} (${i + 1}/${maxAssigneesToAnalyze})`);
    try {
      // Filter PRs by this user
      const userPRs = linkedPRs.filter(pr => pr.author === assignee.login);
      const status = await analyzeUserOptimizedWithPRs(owner, repo, assignee.login, issue, userPRs);
      userStatuses.push(status);
    } catch (error) {
      console.warn(`Failed to analyze ${assignee.login}:`, error);
      // Add default status for failed analysis
      userStatuses.push(createDefaultUserStatus(assignee.login));
    }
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

/**
 * Score a branch name to prioritize likely user branches
 */
function getBranchScore(branchName: string, username: string): number {
  let score = 0;
  const lowerBranch = branchName.toLowerCase();
  const lowerUser = username.toLowerCase();
  
  // High priority: branch contains username
  if (lowerBranch.includes(lowerUser)) score += 100;
  
  // Medium-high priority: feature branches
  if (lowerBranch.startsWith('feature/') || lowerBranch.startsWith('feat/')) score += 50;
  if (lowerBranch.startsWith('fix/') || lowerBranch.startsWith('bugfix/')) score += 50;
  if (lowerBranch.startsWith(`${lowerUser}/`)) score += 80;
  
  // Medium priority: common development patterns
  if (lowerBranch.includes('issue') || lowerBranch.includes('pr-')) score += 30;
  if (lowerBranch.includes('add-') || lowerBranch.includes('implement-')) score += 25;
  
  // Lower priority: version branches (less likely to have user's work)
  if (lowerBranch.includes('release') || lowerBranch.match(/\d+\.\d+/)) score += 10;
  
  // Boost score for recent-looking branches (with dates)
  if (lowerBranch.match(/202[3-5]/)) score += 20;
  
  return score;
}

/**
 * Get the date when a user was assigned to an issue
 */
async function getUserAssignmentDate(
  owner: string,
  repo: string,
  issueNumber: number,
  username: string
): Promise<Date | null> {
  try {
    // Use the rate limit handler method
    const result = await rateLimitHandler.getUserAssignmentDate(owner, repo, issueNumber, username);
    
    if (result.data && result.data.created_at) {
      return new Date(result.data.created_at);
    }
    
    // If no assignment event found, return null
    return null;
  } catch (error) {
    console.warn(`Could not fetch assignment date for ${username}:`, error);
    return null;
  }
}

/**
 * Analyze a single user with minimal API calls and PR information
 */
async function analyzeUserOptimizedWithPRs(
  owner: string,
  repo: string,
  username: string,
  issue: any,
  userPRs: any[]
): Promise<WebUserStatus> {
  const issueCreatedAt = new Date(issue.created_at);
  
  // Get the actual assignment date for this user
  const assignmentDate = await getUserAssignmentDate(owner, repo, issue.number, username);
  const effectiveStartDate = assignmentDate || issueCreatedAt; // Fallback to issue creation if no assignment date
  
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  // Get commits for this user (1 API call)
  let totalCommits = 0;
  let issueCommits = 0;
  let lastActivityDate: Date | null = null;
  let lastCommitDate: Date | null = null;
  const recentCommits: any[] = [];

  // Get the most recent commit by this author (last activity) using the specific endpoint
  let globalLastActivityDate: Date | null = null;
  try {
    console.log(`Getting last activity for ${username} using GET /repos/{owner}/{repo}/commits?author={username}&per_page=1`);
    const { data: lastCommits } = await rateLimitHandler.getLastCommitByAuthor(owner, repo, username);
    if (lastCommits && lastCommits.length > 0) {
      const lastCommit = lastCommits[0];
      if (lastCommit) {
        globalLastActivityDate = new Date(
          lastCommit.commit.author?.date || 
          lastCommit.commit.committer?.date || 
          new Date()
        );
        console.log(`✅ Found last activity for ${username}: ${globalLastActivityDate.toISOString()}`);
      }
    } else {
      console.log(`No commits found for ${username} in repository`);
    }
  } catch (error) {
    console.warn(`Could not fetch last activity for ${username}:`, error);
  }

  try {
    let allUserCommits = [];
    
    // First, try to get commits filtered by author from default branch
    console.log(`Searching for commits by ${username} in default branch...`);
    let { data: commits } = await rateLimitHandler.getCommits(
      owner, 
      repo, 
      username, 
      ninetyDaysAgo.toISOString(),
      50 // Limit to 50 commits
    );
    
    allUserCommits.push(...commits);
    console.log(`Found ${commits.length} commits in default branch`);
    
    // Also search in other branches to catch feature branch work
    try {
      console.log(`Fetching branches for ${owner}/${repo}...`);
      const { data: branches } = await rateLimitHandler.getBranches(owner, repo);
      console.log(`Found ${branches.length} branches to search`);
      
      // Filter out default branches - search ALL other branches for user commits
      const branchesToSearch = branches.filter(branch => 
        branch.name !== 'main' && 
        branch.name !== 'master' && 
        branch.name !== 'develop' // Also skip common develop branch
      );
      
      // Sort branches to prioritize more likely candidates
      const sortedBranches = branchesToSearch.sort((a, b) => {
        // Prioritize branches that might be user's feature branches
        const aScore = getBranchScore(a.name, username);
        const bScore = getBranchScore(b.name, username);
        return bScore - aScore; // Higher score first
      });
      
      console.log(`Searching ${Math.min(sortedBranches.length, 20)} prioritized branches for ${username} commits (out of ${branchesToSearch.length} total)`);
      
      // Limit to first 20 branches to manage API usage, but prioritize smartly
      const branchLimit = Math.min(sortedBranches.length, 20);
      
      for (let i = 0; i < branchLimit; i++) {
        const branch = sortedBranches[i];
        if (!branch) {
          continue; // Guard for noUncheckedIndexedAccess
        }
        
        try {
          console.log(`Searching branch: ${branch.name}`);
          const { data: branchCommits } = await rateLimitHandler.getCommitsFromBranch(
            owner,
            repo,
            branch.name,
            ninetyDaysAgo.toISOString(),
            50 // Get more commits per branch since we're being selective
          );
          
          // Filter commits by user with more flexible matching
          const userCommitsInBranch = branchCommits.filter(commit => {
            const authorLogin = commit.author?.login;
            const authorName = commit.commit.author?.name;
            const authorEmail = commit.commit.author?.email;
            const committerLogin = commit.committer?.login;
            const committerName = commit.commit.committer?.name;
            
            // More comprehensive user matching
            return (
              authorLogin === username ||
              committerLogin === username ||
              authorName === username ||
              committerName === username ||
              authorEmail?.includes(username) ||
              authorEmail?.toLowerCase().includes(username.toLowerCase()) ||
              (authorName && authorName.toLowerCase().includes(username.toLowerCase())) ||
              (committerName && committerName.toLowerCase().includes(username.toLowerCase())) ||
              // Also check if commit message mentions the user (for co-authored commits)
              commit.commit.message.toLowerCase().includes(`co-authored-by: ${username.toLowerCase()}`)
            );
          });
          
          if (userCommitsInBranch.length > 0) {
            console.log(`✅ Found ${userCommitsInBranch.length} commits by ${username} in branch ${branch.name}`);
            // Tag commits with their originating branch for downstream logic
            const tagged = userCommitsInBranch.map(c => ({ ...c, _branch: branch.name }));
            allUserCommits.push(...tagged);
          }
          
        } catch (branchError) {
          console.warn(`Could not search branch ${branch.name}:`, branchError instanceof Error ? branchError.message : String(branchError));
        }
      }
    } catch (branchError) {
      console.warn(`Could not fetch branches:`, branchError instanceof Error ? branchError.message : String(branchError));
    }
    
    // Remove duplicates based on SHA
    let uniqueCommits = allUserCommits.filter((commit, index, array) => {
      return array.findIndex(c => c.sha === commit.sha) === index;
    });

    // Also pull commits that reference this issue directly from the issue timeline
    try {
      const { data: timeline } = await rateLimitHandler.getIssueTimeline(owner, repo, issue.number);
      const timelineCommitUrls: string[] = [];

      for (const ev of timeline as any[]) {
        // Look for commit references in cross-referenced/referenced events
        const isRef = (ev?.event === 'cross-referenced' || ev?.event === 'referenced');
        const commitApiUrl: string | undefined = ev?.source?.commit?.url || ev?.commit_url || ev?.commit?.url;
        if (isRef && commitApiUrl) {
          timelineCommitUrls.push(commitApiUrl);
        }
      }

      // Limit to 30 commit detail fetches to manage API usage
      const limitedUrls = timelineCommitUrls.slice(0, 30);
      for (const apiUrl of limitedUrls) {
        try {
          const { data: commitData }: any = await rateLimitHandler.getCommitByApiUrl(apiUrl);
          const authorLogin = commitData?.author?.login || commitData?.commit?.author?.name;
          if (!authorLogin) continue;
          // Only include commits by target user
          if (
            authorLogin === username ||
            (typeof authorLogin === 'string' && authorLogin.toLowerCase() === username.toLowerCase())
          ) {
            const transformed = {
              sha: commitData.sha,
              html_url: commitData.html_url,
              author: commitData.author ? { login: commitData.author.login } : null,
              committer: commitData.committer ? { login: commitData.committer.login } : null,
              commit: commitData.commit,
              _fromTimeline: true as const
            } as any;
            uniqueCommits.push(transformed);
          }
        } catch (e) {
          // ignore commit fetch failures
        }
      }
    } catch (e) {
      console.warn('Could not inspect issue timeline for commit references');
    }

    // Final de-duplication after timeline merge
    uniqueCommits = uniqueCommits.filter((commit, index, array) => array.findIndex(c => c.sha === commit.sha) === index);

    commits = uniqueCommits;
    console.log(`Total unique commits found for ${username}: ${commits.length}`);
    
    // If still no commits found, try the fallback broader search
    if (commits.length === 0) {
      console.log(`No commits found in any branch, trying broader search for ${username}`);
      const { data: allCommits } = await rateLimitHandler.getAllCommits(
        owner,
        repo,
        ninetyDaysAgo.toISOString(),
        100
      );
      
      // Filter commits manually
      commits = allCommits.filter(commit => {
        const authorLogin = commit.author?.login;
        const authorName = commit.commit.author?.name;
        const authorEmail = commit.commit.author?.email;
        const committerLogin = commit.committer?.login;
        const committerName = commit.commit.committer?.name;
        
        return (
          authorLogin === username ||
          committerLogin === username ||
          authorName === username ||
          committerName === username ||
          authorEmail?.includes(username) ||
          (authorName && authorName.toLowerCase().includes(username.toLowerCase())) ||
          (committerName && committerName.toLowerCase().includes(username.toLowerCase()))
        );
      });
      
      console.log(`Found ${commits.length} commits after manual filtering for ${username}`);
    }

    totalCommits = commits.length;
  console.log(`Found ${totalCommits} total commits for ${username} in last 90 days`);
    console.log(`Assignment date: ${assignmentDate ? assignmentDate.toISOString() : 'none'}, Effective start: ${effectiveStartDate.toISOString()}`);

    // Create more flexible issue regex patterns
    const issuePatterns = [
      new RegExp(`#${issue.number}\\b`, 'i'), // Standard #123 pattern (case insensitive)
      new RegExp(`\\b${issue.number}\\b`, 'i'), // Just the number (surrounded by word boundaries)
      new RegExp(`[a-z]+#${issue.number}`, 'i'), // repo#123 or pay#123 patterns
      new RegExp(`fix.*${issue.number}`, 'i'), // "fix 123" or "fixes #123"
      new RegExp(`close.*${issue.number}`, 'i'), // "close 123" or "closes #123"
      new RegExp(`resolve.*${issue.number}`, 'i'), // "resolve 123" or "resolves #123"
      new RegExp(`issue.*${issue.number}`, 'i'), // "issue 123" or "for issue #123"
      new RegExp(`\\(.*${issue.number}.*\\)`, 'i'), // Text in parentheses containing the issue number
    ];
    
    for (const commit of commits) {
      const commitDate = new Date(
        commit.commit.author?.date || 
        commit.commit.committer?.date || 
        new Date()
      );

      // Track the latest commit date for this user in the repository
      if (!lastCommitDate || commitDate > lastCommitDate) {
        lastCommitDate = commitDate;
      }

      // Check if this commit is related to the issue (after assignment date)
      const commitMessage = commit.commit.message;
      const commitDateStr = commitDate.toISOString().split('T')[0]; // Just the date part
      
      console.log(`Checking commit ${commit.sha.substring(0, 7)} (${commitDateStr}): "${commitMessage.split('\n')[0]}"`);
      
      // Test each pattern and log results
      const matchingPatterns = [];
      for (let i = 0; i < issuePatterns.length; i++) {
        const pattern = issuePatterns[i];
        if (pattern && pattern.test(commitMessage)) {
          matchingPatterns.push(i);
        }
      }
      
      // Treat timeline-referenced commits as issue-related
      const isTimelineRef = (commit as any)._fromTimeline === true;
      const isIssueRelated = isTimelineRef || matchingPatterns.length > 0;

      // Fallback: treat commits on user-priority branches as activity even without explicit issue reference
      const branchName = (commit as any)._branch as string | undefined;
      const isUserBranchActivity = !!branchName && getBranchScore(branchName, username) >= 50; // heuristic threshold

      const countsAsActivity = (isIssueRelated || isUserBranchActivity) && commitDate >= effectiveStartDate;
      
      if (countsAsActivity) {
        issueCommits++;
        const tag = isIssueRelated ? 'issue-related' : `branch-activity(${branchName})`;
        console.log(`✅ Counted commit: ${commit.sha.substring(0, 7)} - "${commitMessage.split('\n')[0]}" [${tag}]`);
        
        if (!lastActivityDate || commitDate > lastActivityDate) {
          lastActivityDate = commitDate;
        }

        // Keep track of recent commits (max 5)
        if (recentCommits.length < 5) {
          recentCommits.push({
            sha: commit.sha,
            message: commit.commit.message,
            date: commit.commit.author?.date || commit.commit.committer?.date || new Date().toISOString(),
            url: commit.html_url
          });
        }
      } else if (commitDate >= effectiveStartDate) {
        const reason = !isIssueRelated ? (branchName ? `low-priority branch: ${branchName}` : 'no issue reference') : 'before assignment';
        console.log(`❌ Non-counted commit by ${username}: ${commit.sha.substring(0, 7)} - "${commitMessage.split('\n')[0]}" (${reason})`);
      } else {
        console.log(`⏰ Commit before assignment: ${commit.sha.substring(0, 7)} (${commitDateStr} < ${effectiveStartDate.toISOString().split('T')[0]})`);
      }
    }

    // Sort recent commits by date (newest first)
    recentCommits.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  } catch (error) {
    console.warn(`Could not fetch commits for ${username}:`, error);
    totalCommits = 0;
    issueCommits = 0;
  }

  // Calculate rates and scores
  // Baseline rate: commits per week over the last 90 days
  const baselineRate = totalCommits > 0 ? totalCommits / 13 : 0; // 90 days ≈ 13 weeks
  
  // Current rate: issue-specific commits per week since assignment
  const weeksSinceAssignment = Math.max(1, 
    (Date.now() - effectiveStartDate.getTime()) / (1000 * 60 * 60 * 24 * 7)
  );
  const currentRate = issueCommits > 0 ? issueCommits / weeksSinceAssignment : 0;

  console.log(`📊 Statistics for ${username}:`);
  console.log(`   Total commits (90 days): ${totalCommits}`);
  console.log(`   Issue commits: ${issueCommits}`);
  console.log(`   Baseline rate: ${baselineRate.toFixed(2)} commits/week`);
  console.log(`   Current rate: ${currentRate.toFixed(2)} commits/week`);
  console.log(`   Weeks since assignment: ${weeksSinceAssignment.toFixed(2)}`);
  console.log(`   Global last activity: ${globalLastActivityDate ? globalLastActivityDate.toISOString() : 'none'}`);
  console.log(`   Assignment date: ${assignmentDate ? assignmentDate.toISOString() : 'none'}`);

  // Calculate duration since assignment (Days Active)
  // Use the most recent activity date (global last activity) or assignment date
  const mostRecentActivity = globalLastActivityDate || lastActivityDate;
  const referenceDate = mostRecentActivity && mostRecentActivity > effectiveStartDate 
    ? mostRecentActivity 
    : effectiveStartDate;
  const prDurationHours = Math.max(0, 
    (Date.now() - referenceDate.getTime()) / (1000 * 60 * 60)
  );

  // Calculate consistency score with detailed reasoning
  const scoreResult = calculateConsistencyScore(
    baselineRate,
    currentRate,
    prDurationHours,
    issue.state,
    userPRs,
    lastActivityDate,
    issueCommits,
    assignmentDate
  );
  const consistencyScore = scoreResult.score;
  const scoreBreakdown = scoreResult.scoreBreakdown;
  
  // Check for cookie licking
  const isCookieLicking = prDurationHours > 168 && consistencyScore < 30;

  return {
    username,
    consistencyScore,
    prDurationHours,
    baselineRate,
    currentRate,
    isCookieLicking,
    statusBar: generateStatusBar(consistencyScore),
    lastActivity: globalLastActivityDate ? globalLastActivityDate.toISOString() : null, // Global last activity from GitHub API
    lastCommitDate: globalLastActivityDate ? globalLastActivityDate.toISOString() : null, // Same as lastActivity - most recent commit
    assignmentDate: assignmentDate ? assignmentDate.toISOString() : null,
    scoreBreakdown,
    commits: recentCommits
  };
}

/**
 * Simple PR linking that only checks titles and descriptions
 */
function findLinkedPRsSimple(prs: any[], issue: any): any[] {
  const issueRegex = new RegExp(`#${issue.number}\\b`);
  const linkedPRs = [];

  for (const pr of prs.slice(0, 10)) { // Only check first 10 PRs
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

  return linkedPRs.slice(0, 5); // Return max 5 linked PRs
}

/**
 * Calculate consistency score (0-100) with detailed reasoning
 */
function calculateConsistencyScore(
  baselineRate: number,
  currentRate: number,
  prDurationHours: number,
  issueState: string,
  linkedPRs: any[] = [],
  lastActivityDate: Date | null = null,
  issueCommits: number = 0,
  assignmentDate: Date | null = null
): { score: number; scoreBreakdown: ScoreBreakdown } {
  // Start at 100 as requested
  let score = 100;
  const scoreBreakdown: ScoreBreakdown = {
    pointsAwarded: [],
    pointsDeducted: [],
    finalScore: 0
  };

  // If issue is closed, award 100 and return
  if (issueState === 'closed') {
    scoreBreakdown.pointsAwarded.push({
      points: 100,
      reason: 'Issue successfully completed and closed'
    });
    scoreBreakdown.finalScore = 100;
    return { score: 100, scoreBreakdown };
  }

  // +25 if assigned to a user
  if (assignmentDate) {
    score += 25;
    scoreBreakdown.pointsAwarded.push({ points: 25, reason: 'Assigned to user' });
  }

  // Commit-based adjustments
  if (issueCommits <= 0) {
    score -= 50;
    scoreBreakdown.pointsDeducted.push({ points: 50, reason: 'No commits made on this issue' });
  } else {
    score += 40;
    scoreBreakdown.pointsAwarded.push({ points: 40, reason: 'Commits made on this issue' });
  }

  // Inactivity decay: decrease points according to days inactive
  const daysInactive = Math.max(0, Math.floor(prDurationHours / 24));
  const DAILY_DECAY = 1; // 1 point per day of inactivity
  if (daysInactive > 0) {
    const decay = Math.min(100, daysInactive * DAILY_DECAY);
    score -= decay;
    scoreBreakdown.pointsDeducted.push({ points: decay, reason: `${daysInactive} day(s) inactive` });
  }

  // Clamp to [0, 100]
  score = Math.max(0, Math.min(100, Math.round(score)));
  scoreBreakdown.finalScore = score;
  return { score, scoreBreakdown };
}

/**
 * Create empty analysis for issues with no assignees
 */
function createEmptyAnalysis(issue: any, owner: string, repo: string): IssueAnalysis {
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

/**
 * Create default user status for failed analysis
 */
function createDefaultUserStatus(username: string): WebUserStatus {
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

/**
 * Calculate summary statistics
 */
function calculateSummary(userStatuses: WebUserStatus[]) {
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

/**
 * Get cache statistics
 */
export function getCacheStats() {
  return rateLimitHandler.getCacheStats();
}

/**
 * Clear cache
 */
export function clearCache() {
  return rateLimitHandler.clearCache();
}