import { Octokit } from '@octokit/rest';
import { generateStatusBar } from './utils';
import { RateLimitHandler } from './rate-limit-handler';

// Initialize Octokit with optional authentication for higher rate limits
const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN, // Optional GitHub token for higher rate limits
  request: {
    timeout: 10000, // 10 second timeout
  }
});

// Initialize rate limit handler
const rateLimitHandler = new RateLimitHandler();

export interface ScoreBreakdown {
  pointsAwarded: Array<{
    points: number;
    reason: string;
  }>;
  pointsDeducted: Array<{
    points: number;
    reason: string;
  }>;
  finalScore: number;
}

export interface WebUserStatus {
  username: string;
  consistencyScore: number;
  prDurationHours: number;
  baselineRate: number;
  currentRate: number;
  isCookieLicking: boolean;
  statusBar: string;
  lastActivity: string | null; // ISO string for JSON serialization
  lastCommitDate: string | null; // ISO string for JSON serialization
  assignmentDate: string | null; // ISO string for JSON serialization
  scoreBreakdown: ScoreBreakdown;
  commits: Array<{
    sha: string;
    message: string;
    date: string;
    url: string;
  }>;
}

export interface IssueAnalysis {
  issue: {
    number: number;
    title: string;
    url: string;
    createdAt: string;
    state: string;
    assignees: string[];
  };
  repository: {
    owner: string;
    repo: string;
    url: string;
  };
  userStatuses: WebUserStatus[];
  summary: {
    totalAssignees: number;
    cookieLickers: number;
    averageScore: number;
    mostActiveUser: string | null;
    leastActiveUser: string | null;
  };
  linkedPRs: Array<{
    number: number;
    title: string;
    url: string;
    state: string;
    author: string;
  }>;
}

// Score a branch name to prioritize likely user branches (mirrors optimized tracker logic)
function getBranchScore(branchName: string, username: string): number {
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

/**
 * Main function to analyze a GitHub issue from URL components
 */
export async function analyzeIssueFromURL(
  owner: string,
  repo: string,
  issueNumber: number
): Promise<IssueAnalysis> {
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
  const userStatuses: WebUserStatus[] = [];
  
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
async function assessWebUserStatus(
  owner: string,
  repo: string,
  username: string,
  issue: any
): Promise<WebUserStatus> {
  try {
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

    // Calculate baseline activity (last 90 days)
    const { baselineRate } = await calculateBaselineActivity(owner, repo, username);
    
    // Calculate issue-specific activity
    const { currentRate, issueCommits, lastActivityDate } = await calculateIssueActivity(
      owner, repo, username, issue
    );
    
    // Calculate PR duration (Days Active) - use global last activity if available
    const mostRecentActivity = globalLastActivityDate || lastActivityDate;
    const prDurationHours = calculatePRDuration(issue, mostRecentActivity);
    
    // Calculate consistency score
    const consistencyScore = calculateConsistencyScore(baselineRate, currentRate, prDurationHours);
    
    // Check for cookie licking
    const isCookieLicking = prDurationHours > 168 && consistencyScore < 30;
    
    // Generate status bar
    const statusBar = generateStatusBar(consistencyScore);
    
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
      lastActivity: globalLastActivityDate ? globalLastActivityDate.toISOString() : null, // Convert to ISO string for JSON serialization
      lastCommitDate: globalLastActivityDate ? globalLastActivityDate.toISOString() : null, // Also update lastCommitDate to be consistent
      assignmentDate: null, // Web-tracker doesn't have assignment date info
      scoreBreakdown: {
        pointsAwarded: [{ points: 100, reason: "Base consistency score for assigned developer" }],
        pointsDeducted: [{ points: 100 - consistencyScore, reason: "Score calculated using legacy algorithm" }],
        finalScore: consistencyScore
      },
      commits
    };
  } catch (error) {
    console.warn(`Could not assess user ${username}:`, error);
    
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
}

/**
 * Calculate baseline activity for a user
 */
async function calculateBaselineActivity(
  owner: string,
  repo: string,
  username: string
): Promise<{ baselineRate: number; totalCommits: number }> {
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

    const allUserCommits: any[] = [...defaultBranchCommits];

    // Fetch additional branches and search for user commits there too
    try {
      const { data: branches } = await octokit.repos.listBranches({ owner, repo, per_page: 100 });

      const branchesToSearch = branches.filter(
        (b: any) => b.name !== 'main' && b.name !== 'master' && b.name !== 'develop'
      );

      const sorted = branchesToSearch.sort((a: any, b: any) => getBranchScore(b.name, username) - getBranchScore(a.name, username));
      const limit = Math.min(sorted.length, 20);

      for (let i = 0; i < limit; i++) {
        const branch = sorted[i];
        if (!branch) continue;

        try {
          const { data: branchCommits } = await octokit.repos.listCommits({
            owner,
            repo,
            sha: branch.name,
            since: ninetyDaysAgo.toISOString(),
            per_page: 50
          });

          // Keep only commits authored/committed by the user
          const userCommitsInBranch = branchCommits.filter((commit: any) => {
            const authorLogin = commit.author?.login;
            const authorName = commit.commit?.author?.name;
            const committerLogin = commit.committer?.login;
            const committerName = commit.commit?.committer?.name;
            return (
              authorLogin === username ||
              committerLogin === username ||
              authorName === username ||
              committerName === username ||
              (authorName && authorName.toLowerCase().includes(username.toLowerCase())) ||
              (committerName && committerName.toLowerCase().includes(username.toLowerCase()))
            );
          });

          // Tag commits with the branch to use downstream as activity signal
          const tagged = userCommitsInBranch.map((c: any) => ({ ...c, _branch: branch.name }));
          allUserCommits.push(...tagged);
        } catch (_) {
          // ignore branch-level errors to keep analysis resilient
        }
      }
    } catch (_) {
      // ignore branch listing errors
    }

    // Deduplicate by SHA
    const unique = allUserCommits.filter((c, idx, arr) => arr.findIndex((x: any) => x.sha === c.sha) === idx);

    const totalCommits = unique.length;
    const baselineRate = totalCommits > 0 ? totalCommits / 13 : 0; // 90 days ≈ 13 weeks

    return { baselineRate, totalCommits };
  } catch (error) {
    console.warn(`Could not fetch baseline activity for ${username}:`, error);
    return { baselineRate: 0, totalCommits: 0 };
  }
}

/**
 * Calculate issue-specific activity
 */
async function calculateIssueActivity(
  owner: string,
  repo: string,
  username: string,
  issue: any
): Promise<{ currentRate: number; issueCommits: number; lastActivityDate: Date | null }> {
  try {
    const issueCreatedAt = new Date(issue.created_at);
    let lastActivityDate: Date | null = null;
    let issueCommits = 0;

    // Prefer commits referenced on the issue timeline (covers forks/other branches)
    try {
      const { data: timeline } = await octokit.issues.listEventsForTimeline({
        owner,
        repo,
        issue_number: issue.number,
        mediaType: { previews: ['mockingbird'] }
      } as any);

      const commitApiUrls: string[] = [];
      for (const ev of timeline as any[]) {
        const isRef = (ev?.event === 'cross-referenced' || ev?.event === 'referenced');
        const commitApiUrl: string | undefined = ev?.source?.commit?.url || ev?.commit_url || ev?.commit?.url;
        if (isRef && commitApiUrl) {
          commitApiUrls.push(commitApiUrl);
        }
      }

      // Fetch commit details for up to 30 referenced commits
      const limited = commitApiUrls.slice(0, 30);
      for (const url of limited) {
        try {
          const { data: commitData }: any = await octokit.request(`GET ${url}`);
          const authorLogin = commitData?.author?.login || commitData?.commit?.author?.name;
          if (!authorLogin) continue;
          if (
            authorLogin === username ||
            (typeof authorLogin === 'string' && authorLogin.toLowerCase() === username.toLowerCase())
          ) {
            const commitDate = new Date(
              commitData.commit?.author?.date || commitData.commit?.committer?.date || new Date()
            );
            if (commitDate >= issueCreatedAt) {
              issueCommits++;
              if (!lastActivityDate || commitDate > lastActivityDate) {
                lastActivityDate = commitDate;
              }
            }
          }
        } catch (_) {
          // ignore commit fetch errors
        }
      }
    } catch (_) {
      // ignore timeline errors
    }

    // Calculate weeks since issue creation
    const weeksSinceIssue = Math.max(1,
      (Date.now() - issueCreatedAt.getTime()) / (1000 * 60 * 60 * 24 * 7)
    );
    const currentRate = issueCommits > 0 ? issueCommits / weeksSinceIssue : 0;

    return { currentRate, issueCommits, lastActivityDate };
  } catch (error) {
    console.warn(`Could not calculate issue activity for ${username}:`, error);
    return { currentRate: 0, issueCommits: 0, lastActivityDate: null };
  }
}
/**
 * Find PRs linked to an issue
 */
async function findLinkedPRs(owner: string, repo: string, issue: any): Promise<Array<{
  number: number;
  title: string;
  url: string;
  state: string;
  author: string;
}>> {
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

        const hasIssueReference = commits.some((commit: any) => 
          issueRegex.test(commit.commit.message)
        );

        if (hasIssueReference) {
          linkedPRs.push({
            number: pr.number,
            title: pr.title,
            url: pr.html_url,
            state: pr.state,
            author: pr.user?.login || 'unknown'
          });
        }
      } catch (error) {
        // Skip PRs we can't access
      }
    }

    return linkedPRs;
  } catch (error) {
    console.warn('Could not find linked PRs:', error);
    return [];
  }
}

/**
 * Calculate PR duration in hours
 */
function calculatePRDuration(issue: any, lastActivityDate: Date | null): number {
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
function calculateConsistencyScore(
  baselineRate: number,
  currentRate: number,
  prDurationHours: number
): number {
  let score = 100;

  // Activity penalty (max 50 points)
  if (baselineRate > 0) {
    const activityRatio = Math.min(currentRate / baselineRate, 1);
    const activityPenalty = Math.min(50, (1 - activityRatio) * 50);
    score -= activityPenalty;
  } else if (currentRate === 0) {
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
async function getIssueSpecificCommits(
  owner: string,
  repo: string,
  username: string,
  issue: any,
  limit: number = 10
): Promise<Array<{ sha: string; message: string; date: string; url: string }>> {
  const commits: Array<{ sha: string; message: string; date: string; url: string }> = [];
  const issueCreatedAt = new Date(issue.created_at);

  try {
    // Prefer commits referenced on the issue timeline
    const { data: timeline } = await octokit.issues.listEventsForTimeline({
      owner,
      repo,
      issue_number: issue.number,
      mediaType: { previews: ['mockingbird'] }
    } as any);

    const commitApiUrls: string[] = [];
    for (const ev of timeline as any[]) {
      const isRef = (ev?.event === 'cross-referenced' || ev?.event === 'referenced');
      const commitApiUrl: string | undefined = ev?.source?.commit?.url || ev?.commit_url || ev?.commit?.url;
      if (isRef && commitApiUrl) commitApiUrls.push(commitApiUrl);
    }

    const limited = commitApiUrls.slice(0, 30);
    for (const url of limited) {
      try {
        const { data: commitData }: any = await octokit.request(`GET ${url}`);
        const authorLogin = commitData?.author?.login || commitData?.commit?.author?.name;
        if (!authorLogin) continue;
        if (
          authorLogin === username ||
          (typeof authorLogin === 'string' && authorLogin.toLowerCase() === username.toLowerCase())
        ) {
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
      } catch (_) {
        // ignore errors fetching individual commit
      }
    }

    // Sort by date (newest first) and limit results
    return commits
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, limit);

  } catch (error) {
    console.warn('Error fetching issue-specific commits:', error);
    return [];
  }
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