import { Context } from "probot";
type RepositoryContext = {
    payload: {
        repository: {
            owner: {
                login: string;
            };
            name: string;
        };
        issue?: any;
    };
    octokit: any;
    log: any;
};
export interface UserStatus {
    username: string;
    consistencyScore: number;
    prDurationHours: number;
    baselineRate: number;
    currentRate: number;
    isCookieLicking: boolean;
    statusBar: string;
    lastActivity: Date | null;
}
/**
 * Assesses the status of a user based on their commit activity and time elapsed
 */
export declare function assessUserStatus(context: Context & RepositoryContext, username: string, issue: any): Promise<UserStatus>;
/**
 * Generates a visual status bar from a score (0-100)
 */
export declare function generateStatusBar(score: number): string;
/**
 * Posts a status update comment to the issue
 */
export declare function postStatusUpdate(context: Context & RepositoryContext, usernames: string[], issue?: any): Promise<void>;
/**
 * Generates and posts a timeline comment for a specific user
 */
export declare function generateTimelineComment(context: Context & RepositoryContext, targetUsername: string, issue?: any): Promise<void>;
export {};
//# sourceMappingURL=tracker.d.ts.map