/**
 * SearchService Simple Test
 * Quick validation of core search functionality
 */

import { searchService } from '../services/searchService';
import { SearchScope } from '@axiom/shared-layer';
import * as path from 'path';

async function testSearch() {
  console.log('=== SearchService Simple Test ===\n');

  // Use a smaller test directory (just controllers)
  const testPath = path.join(process.cwd(), 'src/controllers');

  try {
    // Test 1: Validate ripgrep
    console.log('Test 1: Validating ripgrep...');
    const rg = await searchService.validateRipgrep();
    if (!rg.installed) throw new Error('Ripgrep not installed!');
    console.log(`✓ Ripgrep ${rg.version}`);

    // Test 2: Simple search in controllers
    console.log('\nTest 2: Search for "async" in controllers...');
    const result = await searchService.searchFiles(
      {
        projectId: 'test',
        query: 'async',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        maxResults: 5,
      },
      testPath
    );
    console.log(`✓ Found ${result.totalMatches} matches in ${result.totalFiles} files (${result.duration}ms)`);
    
    if (result.results.length > 0) {
      const first = result.results[0];
      console.log(`  First result: ${first.path}`);
      console.log(`    ${first.matchCount} matches`);
    }

    // Test 3: Regex search
    console.log('\nTest 3: Regex search for function definitions...');
    const result2 = await searchService.searchFiles(
      {
        projectId: 'test',
        query: 'function \\w+',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: true,
        maxResults: 3,
      },
      testPath
    );
    console.log(`✓ Found ${result2.totalMatches} regex matches (${result2.duration}ms)`);

    // Test 4: Case-sensitive search
    console.log('\nTest 4: Case-sensitive search for "Response"...');
    const result3 = await searchService.searchFiles(
      {
        projectId: 'test',
        query: 'Response',
        scope: SearchScope.ALL_FILES,
        caseSensitive: true,
        wholeWord: false,
        useRegex: false,
        maxResults: 5,
      },
      testPath
    );
    console.log(`✓ Found ${result3.totalMatches} case-sensitive matches (${result3.duration}ms)`);

    // Test 5: Search with TypeScript files only
    console.log('\nTest 5: Search only in .ts files...');
    const result4 = await searchService.searchFiles(
      {
        projectId: 'test',
        query: 'Request',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        includePatterns: ['*.ts'],
        maxResults: 5,
      },
      testPath
    );
    console.log(`✓ Found ${result4.totalMatches} matches in .ts files (${result4.duration}ms)`);

    // Test 6: Cache test
    console.log('\nTest 6: Cache performance...');
    const query = {
      projectId: 'test',
      query: 'export',
      scope: SearchScope.ALL_FILES,
      caseSensitive: false,
      wholeWord: false,
      useRegex: false,
      maxResults: 3,
    };

    const t1 = Date.now();
    await searchService.searchFiles(query, testPath);
    const d1 = Date.now() - t1;

    const t2 = Date.now();
    await searchService.searchFiles(query, testPath);
    const d2 = Date.now() - t2;

    console.log(`✓ First: ${d1}ms, Cached: ${d2}ms, Speedup: ${((1 - d2/d1) * 100).toFixed(0)}%`);

    // Test 7: Cache stats
    console.log('\nTest 7: Cache stats...');
    const stats = searchService.getCacheStats();
    console.log(`  Cache size: ${stats.size} entries`);

    console.log('\n=== All Tests Passed! ===');
    process.exit(0);
  } catch (error) {
    console.error('\n=== Test Failed ===');
    console.error(error);
    process.exit(1);
  }
}

testSearch();
