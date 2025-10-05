"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.demoAnalysis = void 0;
exports.isDemoUrl = isDemoUrl;
exports.createDemoAnalysisForUrl = createDemoAnalysisForUrl;
// Demo data to use when GitHub API is rate limited or for demonstration
exports.demoAnalysis = {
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
        {
            username: "bob",
            consistencyScore: 45,
            prDurationHours: 120,
            baselineRate: 4.1,
            currentRate: 1.2,
            isCookieLicking: false,
            statusBar: "[▮▮▮▮▯▯▯▯▯▯]",
            lastActivity: new Date("2024-09-30T11:15:00Z"),
            lastCommitDate: new Date("2024-10-01T09:30:00Z"),
            assignmentDate: new Date("2024-09-18T14:30:00Z"),
            scoreBreakdown: {
                pointsAwarded: [
                    { points: 100, reason: "Base consistency score for assigned developer" }
                ],
                pointsDeducted: [
                    { points: 35, reason: "Activity rate decreased by 71% compared to baseline (1.20 vs 4.10 commits/week)" },
                    { points: 20, reason: "Issue assignment duration exceeded recommended 3 days by 2.0 days (5.0 total days)" }
                ],
                finalScore: 45
            },
            commits: [
                {
                    sha: "ghi789b",
                    message: "Start working on issue #42",
                    date: "2024-09-30T11:15:00Z",
                    url: "https://github.com/demo/awesome-project/commit/ghi789b"
                }
            ]
        },
        {
            username: "charlie",
            consistencyScore: 15,
            prDurationHours: 240,
            baselineRate: 2.8,
            currentRate: 0.1,
            isCookieLicking: true,
            statusBar: "[▮▯▯▯▯▯▯▯▯▯]",
            lastActivity: new Date("2024-09-20T14:30:00Z"),
            lastCommitDate: new Date("2024-09-18T10:15:00Z"),
            assignmentDate: new Date("2024-09-17T16:00:00Z"),
            scoreBreakdown: {
                pointsAwarded: [
                    { points: 100, reason: "Base consistency score for assigned developer" }
                ],
                pointsDeducted: [
                    { points: 35, reason: "Activity rate decreased by 96% compared to baseline (0.10 vs 2.80 commits/week)" },
                    { points: 50, reason: "Issue assignment duration exceeded recommended 3 days by 7.0 days (10.0 total days)" }
                ],
                finalScore: 15
            },
            commits: []
        }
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
        },
        {
            number: 119,
            title: "Add tests for cookie detection",
            url: "https://github.com/demo/awesome-project/pull/119",
            state: "closed",
            author: "bob"
        }
    ]
};
function isDemoUrl(url) {
    return url.includes('demo/') || url.includes('example') || url === 'demo';
}
function createDemoAnalysisForUrl(url) {
    // Parse URL to extract issue number if possible
    const issueMatch = url.match(/\/issues\/(\d+)$/);
    const issueNumber = issueMatch && issueMatch[1] ? parseInt(issueMatch[1]) : 42;
    return {
        ...exports.demoAnalysis,
        issue: {
            ...exports.demoAnalysis.issue,
            number: issueNumber,
            url: url
        }
    };
}
//# sourceMappingURL=demo-data.js.map