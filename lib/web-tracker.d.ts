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
    lastActivity: Date | null;
    lastCommitDate: Date | null;
    assignmentDate: Date | null;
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
/**
 * Main function to analyze a GitHub issue from URL components
 */
export declare function analyzeIssueFromURL(owner: string, repo: string, issueNumber: number): Promise<IssueAnalysis>;
//# sourceMappingURL=web-tracker.d.ts.map