import { Octokit } from '@octokit/rest';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Simple in-memory cache
const cache = new Map<string, { data: any; timestamp: number; ttl: number }>();

// Request queue to throttle API calls
const requestQueue: Array<{ resolve: Function; reject: Function; fn: Function }> = [];
let isProcessingQueue = false;
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 1000; // 1 second between requests

export class RateLimitHandler {
  private octokit: Octokit;

  constructor() {
    const githubToken = process.env.GITHUB_TOKEN;
    console.log('GitHub Token loaded:', githubToken ? `${githubToken.substring(0, 20)}...` : 'No token found');
    
    this.octokit = new Octokit({
      auth: githubToken,
      request: {
        timeout: 15000,
      }
    });
  }

  // Cached API request with throttling
  async makeRequest<T>(
    cacheKey: string,
    requestFn: () => Promise<T>,
    ttlMinutes: number = 30
  ): Promise<T> {
    // Check cache first
    const cached = this.getFromCache<T>(cacheKey);
    if (cached) {
      console.log(`Cache hit for: ${cacheKey}`);
      return cached;
    }

    // Queue the request to avoid hitting rate limits
    return new Promise((resolve, reject) => {
      requestQueue.push({
        resolve: (data: T) => {
          this.setCache(cacheKey, data, ttlMinutes);
          resolve(data);
        },
        reject,
        fn: requestFn
      });

      this.processQueue();
    });
  }

  private async processQueue() {
    if (isProcessingQueue || requestQueue.length === 0) {
      return;
    }

    isProcessingQueue = true;

    while (requestQueue.length > 0) {
      const request = requestQueue.shift();
      if (!request) break;

      try {
        // Throttle requests
        const now = Date.now();
        const timeSinceLastRequest = now - lastRequestTime;
        if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
          await this.sleep(MIN_REQUEST_INTERVAL - timeSinceLastRequest);
        }

        console.log(`Making API request (${requestQueue.length + 1} in queue)`);
        const result = await request.fn();
        lastRequestTime = Date.now();
        request.resolve(result);

        // Add small delay between requests
        if (requestQueue.length > 0) {
          await this.sleep(500);
        }

      } catch (error: any) {
        console.warn('API request failed:', error.message);
        request.reject(error);
        
        // If rate limited, wait longer before next request
        if (error.status === 403 && error.message?.includes('rate limit')) {
          console.log('Rate limit detected, waiting 60 seconds...');
          await this.sleep(60000);
        }
      }
    }

    isProcessingQueue = false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private getFromCache<T>(key: string): T | null {
    const cached = cache.get(key);
    if (!cached) return null;

    const now = Date.now();
    if (now - cached.timestamp > cached.ttl) {
      cache.delete(key);
      return null;
    }

    return cached.data as T;
  }

  private setCache(key: string, data: any, ttlMinutes: number) {
    const ttl = ttlMinutes * 60 * 1000; // Convert to milliseconds
    cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl
    });
  }

  // Optimized API methods
  async getIssue(owner: string, repo: string, issueNumber: number) {
    return this.makeRequest(
      `issue-${owner}-${repo}-${issueNumber}`,
      () => this.octokit.issues.get({ owner, repo, issue_number: issueNumber }),
      60 // Cache for 1 hour
    );
  }

  async getCommits(owner: string, repo: string, author: string, since: string, limit: number = 50) {
    return this.makeRequest(
      `commits-${owner}-${repo}-${author}-${since}`,
      () => this.octokit.repos.listCommits({ 
        owner, 
        repo, 
        author, 
        since, 
        per_page: Math.min(limit, 100) 
      }),
      30 // Cache for 30 minutes
    );
  }

  async getPulls(owner: string, repo: string, limit: number = 30) {
    return this.makeRequest(
      `pulls-${owner}-${repo}`,
      () => this.octokit.pulls.list({ 
        owner, 
        repo, 
        state: 'all', 
        per_page: Math.min(limit, 100),
        sort: 'updated',
        direction: 'desc'
      }),
      15 // Cache for 15 minutes
    );
  }

  async getPRCommits(owner: string, repo: string, pullNumber: number) {
    return this.makeRequest(
      `pr-commits-${owner}-${repo}-${pullNumber}`,
      () => this.octokit.pulls.listCommits({ owner, repo, pull_number: pullNumber }),
      30 // Cache for 30 minutes
    );
  }

  async getIssueTimeline(owner: string, repo: string, issueNumber: number) {
    return this.makeRequest(
      `timeline-${owner}-${repo}-${issueNumber}`,
      () => this.octokit.issues.listEventsForTimeline({ owner, repo, issue_number: issueNumber }),
      120 // Cache for 2 hours (assignment events don't change often)
    );
  }

  // Alternative method to get all commits (not filtered by author)
  async getAllCommits(owner: string, repo: string, since: string, limit: number = 50) {
    return this.makeRequest(
      `all-commits-${owner}-${repo}-${since}`,
      () => this.octokit.repos.listCommits({ 
        owner, 
        repo, 
        since, 
        per_page: Math.min(limit, 100) 
      }),
      15 // Cache for 15 minutes (shorter since we filter after)
    );
  }

  // Get repository branches
  async getBranches(owner: string, repo: string) {
    return this.makeRequest(
      `branches-${owner}-${repo}`,
      () => this.octokit.repos.listBranches({ 
        owner, 
        repo, 
        per_page: 100 // Get up to 100 branches
      }),
      60 // Cache for 1 hour
    );
  }

  // Get commits from a specific branch
  async getCommitsFromBranch(owner: string, repo: string, branch: string, since: string, limit: number = 50) {
    return this.makeRequest(
      `commits-${owner}-${repo}-${branch}-${since}`,
      () => this.octokit.repos.listCommits({ 
        owner, 
        repo, 
        sha: branch, // Specify the branch
        since, 
        per_page: Math.min(limit, 100) 
      }),
      30 // Cache for 30 minutes
    );
  }

  // Get commit details by full API URL (works across repos/forks)
  async getCommitByApiUrl(url: string) {
    return this.makeRequest(
      `commit-url-${url}`,
      // Use generic request to follow the provided URL
      () => this.octokit.request(`GET ${url}`),
      60 // Cache for 1 hour
    );
  }

  // Get the most recent commit by a specific author (last activity)
  async getLastCommitByAuthor(owner: string, repo: string, username: string) {
    return this.makeRequest(
      `last-commit-${owner}-${repo}-${username}`,
      () => this.octokit.repos.listCommits({ 
        owner, 
        repo, 
        author: username, 
        per_page: 1 // Only get the most recent commit
      }),
      15 // Cache for 15 minutes (shorter cache since this is for "last activity")
    );
  }

  // Get user assignment date from issue timeline
  async getUserAssignmentDate(owner: string, repo: string, issueNumber: number, username: string) {
    return this.makeRequest(
      `assignment-${owner}-${repo}-${issueNumber}-${username}`,
      async () => {
        const { data: timeline } = await this.octokit.issues.listEventsForTimeline({ 
          owner, 
          repo, 
          issue_number: issueNumber 
        });
        
        // Look for assignment events for this user
        for (const event of timeline) {
          if ((event as any).event === 'assigned' && 
              (event as any).assignee?.login === username && 
              (event as any).created_at) {
            return { data: { created_at: (event as any).created_at } };
          }
        }
        
        return { data: null };
      },
      60 // Cache for 1 hour
    );
  }

  // Get rate limit status
  async getRateLimit() {
    try {
      const { data } = await this.octokit.rateLimit.get();
      return data;
    } catch (error) {
      return null;
    }
  }

  // Clear cache
  clearCache() {
    cache.clear();
  }

  // Get cache stats
  getCacheStats() {
    return {
      size: cache.size,
      keys: Array.from(cache.keys())
    };
  }
}