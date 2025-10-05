import { IssueAnalysis } from './web-tracker';
/**
 * Optimized analysis that minimizes API calls
 */
export declare function analyzeIssueOptimized(owner: string, repo: string, issueNumber: number): Promise<IssueAnalysis>;
/**
 * Get cache statistics
 */
export declare function getCacheStats(): {
    size: number;
    keys: string[];
};
/**
 * Clear cache
 */
export declare function clearCache(): void;
//# sourceMappingURL=optimized-tracker.d.ts.map