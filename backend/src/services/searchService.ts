import { spawn } from 'child_process';
import { EventEmitter } from 'events';
import * as path from 'path';
import * as fs from 'fs/promises';
import {
  SearchQuery,
  SearchResult,
  SearchMatch,
  SearchResponse,
  SearchScope,
  ErrorCode,
} from '@axiom/shared-layer';
import { AppError } from '../middleware/errorHandler';

/**
 * SearchService
 * Fast file searching using ripgrep (rg)
 * 
 * Features:
 * - Lightning-fast regex search with ripgrep
 * - Scope filtering (all files, current file, open files)
 * - Case-sensitive/insensitive search
 * - Whole word matching
 * - Regex support
 * - Include/exclude patterns (glob)
 * - Automatic .gitignore respect
 * - Match highlighting with line numbers
 * - Result limiting
 */

export interface RipgrepMatch {
  type: 'match';
  data: {
    path: {
      text: string;
    };
    lines: {
      text: string;
    };
    line_number: number;
    absolute_offset: number;
    submatches: Array<{
      match: {
        text: string;
      };
      start: number;
      end: number;
    }>;
  };
}

export interface RipgrepSummary {
  type: 'summary';
  data: {
    elapsed_total: {
      secs: number;
      nanos: number;
    };
    stats: {
      elapsed: {
        secs: number;
        nanos: number;
      };
      searches: number;
      searches_with_match: number;
      bytes_searched: number;
      bytes_printed: number;
      matched_lines: number;
      matches: number;
    };
  };
}

/**
 * SearchService - Service for fast file searching
 */
class SearchService extends EventEmitter {
  private searchCache: Map<string, { result: SearchResponse; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  /**
   * Search files using ripgrep
   */
  async searchFiles(query: SearchQuery, projectPath: string): Promise<SearchResponse> {
    const startTime = Date.now();

    // Check cache
    const cacheKey = this.getCacheKey(query);
    const cached = this.searchCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.result;
    }

    try {
      // Build ripgrep arguments
      const rgArgs = this.buildRipgrepArgs(query, projectPath);

      // Execute ripgrep
      const rgOutput = await this.executeRipgrep(rgArgs, projectPath);

      // Parse ripgrep output
      const searchResults = this.parseRipgrepOutput(rgOutput, query.maxResults);

      // Calculate statistics
      const totalMatches = searchResults.reduce((sum, r) => sum + r.matchCount, 0);
      const totalFiles = searchResults.length;
      const duration = Date.now() - startTime;

      const response: SearchResponse = {
        query,
        results: searchResults,
        totalMatches,
        totalFiles,
        duration,
        hasMore: searchResults.length >= query.maxResults,
      };

      // Cache result
      this.searchCache.set(cacheKey, {
        result: response,
        timestamp: Date.now(),
      });

      return response;
    } catch (error) {
      throw new AppError(
        500,
        ErrorCode.INTERNAL_ERROR,
        `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Search in specific files only (for OPEN_FILES or CURRENT_FILE scope)
   */
  async searchInFiles(
    query: SearchQuery,
    projectPath: string,
    filePaths: string[]
  ): Promise<SearchResponse> {
    const startTime = Date.now();

    if (filePaths.length === 0) {
      return {
        query,
        results: [],
        totalMatches: 0,
        totalFiles: 0,
        duration: Date.now() - startTime,
        hasMore: false,
      };
    }

    try {
      // Build ripgrep arguments with specific files
      const rgArgs = this.buildRipgrepArgs(query, projectPath);
      
      // Add specific files to search
      rgArgs.push(...filePaths.map(fp => path.join(projectPath, fp)));

      // Execute ripgrep
      const rgOutput = await this.executeRipgrep(rgArgs, projectPath);

      // Parse ripgrep output
      const searchResults = this.parseRipgrepOutput(rgOutput, query.maxResults);

      const totalMatches = searchResults.reduce((sum, r) => sum + r.matchCount, 0);
      const totalFiles = searchResults.length;
      const duration = Date.now() - startTime;

      return {
        query,
        results: searchResults,
        totalMatches,
        totalFiles,
        duration,
        hasMore: searchResults.length >= query.maxResults,
      };
    } catch (error) {
      throw new AppError(
        500,
        ErrorCode.INTERNAL_ERROR,
        `Search in files failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Build ripgrep command arguments
   */
  private buildRipgrepArgs(query: SearchQuery, projectPath: string): string[] {
    const args: string[] = [
      '--json', // JSON output for parsing
      '--line-number', // Include line numbers
      '--column', // Include column numbers
      '--with-filename', // Include filename in output
      '--color=never', // No color codes in output
    ];

    // Case sensitivity
    if (query.caseSensitive) {
      args.push('--case-sensitive');
    } else {
      args.push('--ignore-case');
    }

    // Whole word matching
    if (query.wholeWord) {
      args.push('--word-regexp');
    }

    // Max results (ripgrep uses --max-count per file)
    // We'll handle total limit in parsing
    args.push('--max-count', String(query.maxResults));

    // Include patterns (glob)
    if (query.includePatterns && query.includePatterns.length > 0) {
      query.includePatterns.forEach(pattern => {
        args.push('--glob', pattern);
      });
    }

    // Exclude patterns (glob)
    if (query.excludePatterns && query.excludePatterns.length > 0) {
      query.excludePatterns.forEach(pattern => {
        args.push('--glob', `!${pattern}`);
      });
    } else {
      // Default excludes
      const defaultExcludes = [
        '!node_modules/**',
        '!.git/**',
        '!dist/**',
        '!build/**',
        '!*.min.js',
        '!*.min.css',
        '!package-lock.json',
        '!yarn.lock',
        '!pnpm-lock.yaml',
      ];
      defaultExcludes.forEach(pattern => {
        args.push('--glob', pattern);
      });
    }

    // Respect .gitignore (use standard ignores for better performance)
    // args.push('--no-ignore-vcs'); // Removed - respect .gitignore by default
    args.push('--follow'); // Follow symlinks

    // Add search pattern (MUST be after all other arguments)
    if (query.useRegex) {
      // Regex pattern
      args.push('-e', query.query);
    } else {
      // Fixed string search
      args.push('--fixed-strings');
      args.push('-e', query.query);
    }

    // Add search path (current directory relative to cwd)
    args.push('.');

    return args;
  }

  /**
   * Execute ripgrep command
   */
  private async executeRipgrep(args: string[], cwd: string): Promise<string> {
    return new Promise((resolve, reject) => {
      let stdout = '';
      let stderr = '';

      const rgProcess = spawn('rg', args, {
        cwd,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      rgProcess.stdout.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      rgProcess.stderr.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      rgProcess.on('exit', (code) => {
        // Exit code 0: matches found
        // Exit code 1: no matches found (not an error)
        // Exit code 2: error occurred
        if (code === 0 || code === 1) {
          resolve(stdout);
        } else {
          reject(new Error(`Ripgrep failed with code ${code}: ${stderr}`));
        }
      });

      rgProcess.on('error', (error) => {
        reject(new Error(`Failed to spawn ripgrep: ${error.message}`));
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        rgProcess.kill('SIGTERM');
        reject(new Error('Search timed out after 10 seconds'));
      }, 10000);
    });
  }

  /**
   * Parse ripgrep JSON output
   */
  private parseRipgrepOutput(output: string, maxResults: number): SearchResult[] {
    if (!output.trim()) {
      return [];
    }

    const lines = output.trim().split('\n');
    const fileMatches: Map<string, SearchMatch[]> = new Map();
    let totalResults = 0;

    for (const line of lines) {
      if (totalResults >= maxResults) break;

      try {
        const parsed = JSON.parse(line);

        if (parsed.type === 'match') {
          const match = parsed as RipgrepMatch;
          const filePath = match.data.path.text;
          const lineNumber = match.data.line_number;
          const lineText = match.data.lines.text;

          // Process each submatch in the line
          for (const submatch of match.data.submatches) {
            if (totalResults >= maxResults) break;

            const searchMatch: SearchMatch = {
              line: lineNumber,
              column: submatch.start,
              length: submatch.end - submatch.start,
              lineText: lineText.trimEnd(),
              matchText: submatch.match.text,
            };

            if (!fileMatches.has(filePath)) {
              fileMatches.set(filePath, []);
            }
            fileMatches.get(filePath)!.push(searchMatch);
            totalResults++;
          }
        }
      } catch (error) {
        // Skip malformed JSON lines
        console.warn('Failed to parse ripgrep line:', line);
      }
    }

    // Convert to SearchResult array
    const results: SearchResult[] = [];
    for (const [filePath, matches] of fileMatches.entries()) {
      results.push({
        id: crypto.randomUUID(),
        path: filePath,
        matches,
        matchCount: matches.length,
      });
    }

    return results;
  }

  /**
   * Generate cache key for query
   */
  private getCacheKey(query: SearchQuery): string {
    return JSON.stringify({
      projectId: query.projectId,
      query: query.query,
      scope: query.scope,
      caseSensitive: query.caseSensitive,
      wholeWord: query.wholeWord,
      useRegex: query.useRegex,
      includePatterns: query.includePatterns,
      excludePatterns: query.excludePatterns,
      maxResults: query.maxResults,
    });
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.searchCache.clear();
  }

  /**
   * Clear cache for specific project
   */
  clearProjectCache(projectId: string): void {
    for (const [key, value] of this.searchCache.entries()) {
      if (key.includes(`"projectId":"${projectId}"`)) {
        this.searchCache.delete(key);
      }
    }
  }

  /**
   * Clean up expired cache entries
   */
  cleanupCache(): void {
    const now = Date.now();
    for (const [key, value] of this.searchCache.entries()) {
      if (now - value.timestamp > this.CACHE_TTL) {
        this.searchCache.delete(key);
      }
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number;
    entries: number;
    oldestEntry: number | null;
  } {
    let oldestTimestamp: number | null = null;

    for (const value of this.searchCache.values()) {
      if (oldestTimestamp === null || value.timestamp < oldestTimestamp) {
        oldestTimestamp = value.timestamp;
      }
    }

    return {
      size: this.searchCache.size,
      entries: this.searchCache.size,
      oldestEntry: oldestTimestamp,
    };
  }

  /**
   * Validate ripgrep is installed
   */
  async validateRipgrep(): Promise<{ installed: boolean; version: string | null }> {
    try {
      const version = await this.executeRipgrep(['--version'], process.cwd());
      const match = version.match(/ripgrep (\d+\.\d+\.\d+)/);
      return {
        installed: true,
        version: match ? match[1] : version.split('\n')[0],
      };
    } catch (error) {
      return {
        installed: false,
        version: null,
      };
    }
  }
}

// Export singleton instance
export const searchService = new SearchService();

// Clean up cache every 10 minutes
setInterval(() => {
  searchService.cleanupCache();
}, 10 * 60 * 1000);
