export declare class RateLimitHandler {
    private octokit;
    constructor();
    makeRequest<T>(cacheKey: string, requestFn: () => Promise<T>, ttlMinutes?: number): Promise<T>;
    private processQueue;
    private sleep;
    private getFromCache;
    private setCache;
    getIssue(owner: string, repo: string, issueNumber: number): Promise<import("@octokit/types").OctokitResponse<{
        id: number;
        node_id: string;
        url: string;
        repository_url: string;
        labels_url: string;
        comments_url: string;
        events_url: string;
        html_url: string;
        number: number;
        state: string;
        state_reason?: "completed" | "reopened" | "not_planned" | null;
        title: string;
        body?: string | null;
        user: import("@octokit/openapi-types").components["schemas"]["nullable-simple-user"];
        labels: import("@octokit/openapi-types").OneOf<[string, {
            id?: number;
            node_id?: string;
            url?: string;
            name?: string;
            description?: string | null;
            color?: string | null;
            default?: boolean;
        }]>[];
        assignee: import("@octokit/openapi-types").components["schemas"]["nullable-simple-user"];
        assignees?: import("@octokit/openapi-types").components["schemas"]["simple-user"][] | null;
        milestone: import("@octokit/openapi-types").components["schemas"]["nullable-milestone"];
        locked: boolean;
        active_lock_reason?: string | null;
        comments: number;
        pull_request?: {
            merged_at?: string | null;
            diff_url: string | null;
            html_url: string | null;
            patch_url: string | null;
            url: string | null;
        };
        closed_at: string | null;
        created_at: string;
        updated_at: string;
        draft?: boolean;
        closed_by?: import("@octokit/openapi-types").components["schemas"]["nullable-simple-user"];
        body_html?: string;
        body_text?: string;
        timeline_url?: string;
        type?: import("@octokit/openapi-types").components["schemas"]["issue-type"];
        repository?: import("@octokit/openapi-types").components["schemas"]["repository"];
        performed_via_github_app?: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        author_association: import("@octokit/openapi-types").components["schemas"]["author-association"];
        reactions?: import("@octokit/openapi-types").components["schemas"]["reaction-rollup"];
        sub_issues_summary?: import("@octokit/openapi-types").components["schemas"]["sub-issues-summary"];
    }, 200>>;
    getCommits(owner: string, repo: string, author: string, since: string, limit?: number): Promise<import("@octokit/types").OctokitResponse<{
        url: string;
        sha: string;
        node_id: string;
        html_url: string;
        comments_url: string;
        commit: {
            url: string;
            author: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            committer: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            message: string;
            comment_count: number;
            tree: {
                sha: string;
                url: string;
            };
            verification?: import("@octokit/openapi-types").components["schemas"]["verification"];
        };
        author: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        committer: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        parents: {
            sha: string;
            url: string;
            html_url?: string;
        }[];
        stats?: {
            additions?: number;
            deletions?: number;
            total?: number;
        };
        files?: import("@octokit/openapi-types").components["schemas"]["diff-entry"][];
    }[], 200>>;
    getPulls(owner: string, repo: string, limit?: number): Promise<import("@octokit/types").OctokitResponse<{
        url: string;
        id: number;
        node_id: string;
        html_url: string;
        diff_url: string;
        patch_url: string;
        issue_url: string;
        commits_url: string;
        review_comments_url: string;
        review_comment_url: string;
        comments_url: string;
        statuses_url: string;
        number: number;
        state: string;
        locked: boolean;
        title: string;
        user: import("@octokit/openapi-types").components["schemas"]["nullable-simple-user"];
        body: string | null;
        labels: {
            id: number;
            node_id: string;
            url: string;
            name: string;
            description: string;
            color: string;
            default: boolean;
        }[];
        milestone: import("@octokit/openapi-types").components["schemas"]["nullable-milestone"];
        active_lock_reason?: string | null;
        created_at: string;
        updated_at: string;
        closed_at: string | null;
        merged_at: string | null;
        merge_commit_sha: string | null;
        assignee: import("@octokit/openapi-types").components["schemas"]["nullable-simple-user"];
        assignees?: import("@octokit/openapi-types").components["schemas"]["simple-user"][] | null;
        requested_reviewers?: import("@octokit/openapi-types").components["schemas"]["simple-user"][] | null;
        requested_teams?: import("@octokit/openapi-types").components["schemas"]["team"][] | null;
        head: {
            label: string;
            ref: string;
            repo: import("@octokit/openapi-types").components["schemas"]["repository"];
            sha: string;
            user: import("@octokit/openapi-types").components["schemas"]["nullable-simple-user"];
        };
        base: {
            label: string;
            ref: string;
            repo: import("@octokit/openapi-types").components["schemas"]["repository"];
            sha: string;
            user: import("@octokit/openapi-types").components["schemas"]["nullable-simple-user"];
        };
        _links: {
            comments: import("@octokit/openapi-types").components["schemas"]["link"];
            commits: import("@octokit/openapi-types").components["schemas"]["link"];
            statuses: import("@octokit/openapi-types").components["schemas"]["link"];
            html: import("@octokit/openapi-types").components["schemas"]["link"];
            issue: import("@octokit/openapi-types").components["schemas"]["link"];
            review_comments: import("@octokit/openapi-types").components["schemas"]["link"];
            review_comment: import("@octokit/openapi-types").components["schemas"]["link"];
            self: import("@octokit/openapi-types").components["schemas"]["link"];
        };
        author_association: import("@octokit/openapi-types").components["schemas"]["author-association"];
        auto_merge: import("@octokit/openapi-types").components["schemas"]["auto-merge"];
        draft?: boolean;
    }[], 200>>;
    getPRCommits(owner: string, repo: string, pullNumber: number): Promise<import("@octokit/types").OctokitResponse<{
        url: string;
        sha: string;
        node_id: string;
        html_url: string;
        comments_url: string;
        commit: {
            url: string;
            author: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            committer: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            message: string;
            comment_count: number;
            tree: {
                sha: string;
                url: string;
            };
            verification?: import("@octokit/openapi-types").components["schemas"]["verification"];
        };
        author: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        committer: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        parents: {
            sha: string;
            url: string;
            html_url?: string;
        }[];
        stats?: {
            additions?: number;
            deletions?: number;
            total?: number;
        };
        files?: import("@octokit/openapi-types").components["schemas"]["diff-entry"][];
    }[], 200>>;
    getIssueTimeline(owner: string, repo: string, issueNumber: number): Promise<import("@octokit/types").OctokitResponse<({
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        label: {
            name: string;
            color: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        label: {
            name: string;
            color: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        milestone: {
            title: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        milestone: {
            title: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        rename: {
            from: string;
            to: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        review_requester: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        requested_team?: import("@octokit/openapi-types").components["schemas"]["team"];
        requested_reviewer?: import("@octokit/openapi-types").components["schemas"]["simple-user"];
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        review_requester: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        requested_team?: import("@octokit/openapi-types").components["schemas"]["team"];
        requested_reviewer?: import("@octokit/openapi-types").components["schemas"]["simple-user"];
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        dismissed_review: {
            state: string;
            review_id: number;
            dismissal_message: string | null;
            dismissal_commit_id?: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        lock_reason: string | null;
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        project_card?: {
            id: number;
            url: string;
            project_id: number;
            project_url: string;
            column_name: string;
            previous_column_name?: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        project_card?: {
            id: number;
            url: string;
            project_id: number;
            project_url: string;
            column_name: string;
            previous_column_name?: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        project_card?: {
            id: number;
            url: string;
            project_id: number;
            project_url: string;
            column_name: string;
            previous_column_name?: string;
        };
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["integration"];
        project_card?: {
            id: number;
            url: string;
            project_id: number;
            project_url: string;
            column_name: string;
            previous_column_name?: string;
        };
    } | {
        event: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        id: number;
        node_id: string;
        url: string;
        body?: string;
        body_text?: string;
        body_html?: string;
        html_url: string;
        user: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        created_at: string;
        updated_at: string;
        issue_url: string;
        author_association: import("@octokit/openapi-types").components["schemas"]["author-association"];
        performed_via_github_app?: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        reactions?: import("@octokit/openapi-types").components["schemas"]["reaction-rollup"];
    } | {
        event: string;
        actor?: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        created_at: string;
        updated_at: string;
        source: {
            type?: string;
            issue?: import("@octokit/openapi-types").components["schemas"]["issue"];
        };
    } | {
        event?: string;
        sha: string;
        node_id: string;
        url: string;
        author: {
            date: string;
            email: string;
            name: string;
        };
        committer: {
            date: string;
            email: string;
            name: string;
        };
        message: string;
        tree: {
            sha: string;
            url: string;
        };
        parents: {
            sha: string;
            url: string;
            html_url: string;
        }[];
        verification: {
            verified: boolean;
            reason: string;
            signature: string | null;
            payload: string | null;
            verified_at: string | null;
        };
        html_url: string;
    } | {
        event: string;
        id: number;
        node_id: string;
        user: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        body: string | null;
        state: string;
        html_url: string;
        pull_request_url: string;
        _links: {
            html: {
                href: string;
            };
            pull_request: {
                href: string;
            };
        };
        submitted_at?: string;
        commit_id: string;
        body_html?: string;
        body_text?: string;
        author_association: import("@octokit/openapi-types").components["schemas"]["author-association"];
    } | {
        event?: string;
        node_id?: string;
        comments?: import("@octokit/openapi-types").components["schemas"]["pull-request-review-comment"][];
    } | {
        event?: string;
        node_id?: string;
        commit_id?: string;
        comments?: import("@octokit/openapi-types").components["schemas"]["commit-comment"][];
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        assignee: import("@octokit/openapi-types").components["schemas"]["simple-user"];
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        assignee: import("@octokit/openapi-types").components["schemas"]["simple-user"];
    } | {
        id: number;
        node_id: string;
        url: string;
        actor: import("@octokit/openapi-types").components["schemas"]["simple-user"];
        event: string;
        commit_id: string | null;
        commit_url: string | null;
        created_at: string;
        performed_via_github_app: import("@octokit/openapi-types").components["schemas"]["nullable-integration"];
        state_reason?: string | null;
    })[], 200>>;
    getAllCommits(owner: string, repo: string, since: string, limit?: number): Promise<import("@octokit/types").OctokitResponse<{
        url: string;
        sha: string;
        node_id: string;
        html_url: string;
        comments_url: string;
        commit: {
            url: string;
            author: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            committer: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            message: string;
            comment_count: number;
            tree: {
                sha: string;
                url: string;
            };
            verification?: import("@octokit/openapi-types").components["schemas"]["verification"];
        };
        author: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        committer: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        parents: {
            sha: string;
            url: string;
            html_url?: string;
        }[];
        stats?: {
            additions?: number;
            deletions?: number;
            total?: number;
        };
        files?: import("@octokit/openapi-types").components["schemas"]["diff-entry"][];
    }[], 200>>;
    getBranches(owner: string, repo: string): Promise<import("@octokit/types").OctokitResponse<{
        name: string;
        commit: {
            sha: string;
            url: string;
        };
        protected: boolean;
        protection?: import("@octokit/openapi-types").components["schemas"]["branch-protection"];
        protection_url?: string;
    }[], 200>>;
    getCommitsFromBranch(owner: string, repo: string, branch: string, since: string, limit?: number): Promise<import("@octokit/types").OctokitResponse<{
        url: string;
        sha: string;
        node_id: string;
        html_url: string;
        comments_url: string;
        commit: {
            url: string;
            author: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            committer: import("@octokit/openapi-types").components["schemas"]["nullable-git-user"];
            message: string;
            comment_count: number;
            tree: {
                sha: string;
                url: string;
            };
            verification?: import("@octokit/openapi-types").components["schemas"]["verification"];
        };
        author: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        committer: import("@octokit/openapi-types").components["schemas"]["simple-user"] | import("@octokit/openapi-types").components["schemas"]["empty-object"] | null;
        parents: {
            sha: string;
            url: string;
            html_url?: string;
        }[];
        stats?: {
            additions?: number;
            deletions?: number;
            total?: number;
        };
        files?: import("@octokit/openapi-types").components["schemas"]["diff-entry"][];
    }[], 200>>;
    getCommitByApiUrl(url: string): Promise<import("@octokit/types").OctokitResponse<any, number>>;
    getRateLimit(): Promise<{
        resources: {
            core: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            graphql?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            search: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            code_search?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            source_import?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            integration_manifest?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            code_scanning_upload?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            actions_runner_registration?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            scim?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            dependency_snapshots?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
            code_scanning_autofix?: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
        };
        rate: import("@octokit/openapi-types").components["schemas"]["rate-limit"];
    } | null>;
    clearCache(): void;
    getCacheStats(): {
        size: number;
        keys: string[];
    };
}
//# sourceMappingURL=rate-limit-handler.d.ts.map