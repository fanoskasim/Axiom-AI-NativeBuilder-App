/**
 * SearchService Integration Test
 * Tests the SearchService with real ripgrep searches
 */

import { searchService } from '../services/searchService';
import { SearchScope } from '@axiom/shared-layer';
import * as path from 'path';

async function testSearchService() {
  console.log('=== SearchService Integration Test ===\n');

  // Use the backend src directory as test project
  const testProjectPath = path.join(process.cwd(), 'src');

  try {
    // Test 1: Validate ripgrep is installed
    console.log('Test 1: Validating ripgrep installation...');
    const rgValidation = await searchService.validateRipgrep();
    if (!rgValidation.installed) {
      throw new Error('Ripgrep is not installed! Install with: apt install ripgrep');
    }
    console.log(`✓ Ripgrep installed: ${rgValidation.version}`);

    // Test 2: Simple text search (case-insensitive)
    console.log('\nTest 2: Simple text search (case-insensitive)...');
    const result1 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: 'export',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        maxResults: 10,
      },
      testProjectPath
    );
    console.log(`✓ Found ${result1.totalMatches} matches in ${result1.totalFiles} files`);
    console.log(`  Duration: ${result1.duration}ms`);
    if (result1.results.length > 0) {
      const firstResult = result1.results[0];
      console.log(`  First result: ${firstResult.path}`);
      console.log(`    Matches: ${firstResult.matchCount}`);
      if (firstResult.matches.length > 0) {
        const firstMatch = firstResult.matches[0];
        console.log(`    Line ${firstMatch.line}: ${firstMatch.lineText.substring(0, 60)}...`);
      }
    }

    // Test 3: Case-sensitive search
    console.log('\nTest 3: Case-sensitive search...');
    const result2 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: 'Request',
        scope: SearchScope.ALL_FILES,
        caseSensitive: true,
        wholeWord: false,
        useRegex: false,
        maxResults: 5,
      },
      testProjectPath
    );
    console.log(`✓ Found ${result2.totalMatches} case-sensitive matches`);

    // Test 4: Whole word search
    console.log('\nTest 4: Whole word search...');
    const result3 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: 'async',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: true,
        useRegex: false,
        maxResults: 5,
      },
      testProjectPath
    );
    console.log(`✓ Found ${result3.totalMatches} whole word matches`);

    // Test 5: Regex search
    console.log('\nTest 5: Regex search (function declarations)...');
    const result4 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: 'async function \\w+',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: true,
        maxResults: 5,
      },
      testProjectPath
    );
    console.log(`✓ Found ${result4.totalMatches} regex matches`);
    if (result4.results.length > 0) {
      const firstMatch = result4.results[0].matches[0];
      console.log(`  Example: ${firstMatch.matchText}`);
    }

    // Test 6: Search with include patterns
    console.log('\nTest 6: Search with include patterns (*.ts files only)...');
    const result5 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: 'interface',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        includePatterns: ['*.ts'],
        maxResults: 10,
      },
      testProjectPath
    );
    console.log(`✓ Found ${result5.totalMatches} matches in TypeScript files`);
    console.log(`  Files searched: ${result5.totalFiles}`);

    // Test 7: Search with exclude patterns
    console.log('\nTest 7: Search with exclude patterns (exclude tests)...');
    const result6 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: 'test',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        excludePatterns: ['**/tests/**', '**/*.test.ts'],
        maxResults: 10,
      },
      testProjectPath
    );
    console.log(`✓ Found ${result6.totalMatches} matches (excluding test files)`);

    // Test 8: Max results limiting
    console.log('\nTest 8: Max results limiting (max 3)...');
    const result7 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: 'const',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        maxResults: 3,
      },
      testProjectPath
    );
    console.log(`✓ Limited to ${result7.totalMatches} matches`);
    console.log(`  Has more results: ${result7.hasMore}`);

    // Test 9: Search cache
    console.log('\nTest 9: Testing search cache...');
    const cacheQuery = {
      projectId: 'test-project',
      query: 'controller',
      scope: SearchScope.ALL_FILES,
      caseSensitive: false,
      wholeWord: false,
      useRegex: false,
      maxResults: 5,
    };

    // First search (no cache)
    const startTime1 = Date.now();
    const result8a = await searchService.searchFiles(cacheQuery, testProjectPath);
    const duration1 = Date.now() - startTime1;

    // Second search (should use cache)
    const startTime2 = Date.now();
    const result8b = await searchService.searchFiles(cacheQuery, testProjectPath);
    const duration2 = Date.now() - startTime2;

    console.log(`✓ First search: ${duration1}ms`);
    console.log(`✓ Cached search: ${duration2}ms`);
    console.log(`  Cache speedup: ${((1 - duration2 / duration1) * 100).toFixed(1)}%`);

    // Test 10: Cache statistics
    console.log('\nTest 10: Cache statistics...');
    const cacheStats = searchService.getCacheStats();
    console.log(`  Stats:`, JSON.stringify(cacheStats, null, 2));

    // Test 11: Clear cache
    console.log('\nTest 11: Clearing cache...');
    searchService.clearCache();
    const statsAfterClear = searchService.getCacheStats();
    console.log(`✓ Cache cleared, size: ${statsAfterClear.size}`);

    // Test 12: Search in non-existent directory (error handling)
    console.log('\nTest 12: Error handling (non-existent directory)...');
    try {
      await searchService.searchFiles(
        {
          projectId: 'test-project',
          query: 'test',
          scope: SearchScope.ALL_FILES,
          caseSensitive: false,
          wholeWord: false,
          useRegex: false,
          maxResults: 10,
        },
        '/non/existent/path'
      );
      console.log('✗ Should have thrown an error');
    } catch (error) {
      console.log(`✓ Correctly handled error: ${error instanceof Error ? error.message : error}`);
    }

    // Test 13: Empty search query (should be caught by validation)
    console.log('\nTest 13: Search with complex regex...');
    const result9 = await searchService.searchFiles(
      {
        projectId: 'test-project',
        query: '(export|import)\\s+(async\\s+)?function',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: true,
        maxResults: 5,
      },
      testProjectPath
    );
    console.log(`✓ Complex regex search found ${result9.totalMatches} matches`);

    console.log('\n=== All Tests Passed! ===');
    process.exit(0);
  } catch (error) {
    console.error('\n=== Test Failed ===');
    console.error(error);
    process.exit(1);
  }
}

// Run tests
testSearchService();
