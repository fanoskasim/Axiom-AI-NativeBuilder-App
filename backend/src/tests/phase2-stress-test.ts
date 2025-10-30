#!/usr/bin/env tsx

/**
 * Phase 2 Stress Test - Performance & Concurrent Operations
 * 
 * Tests system behavior under load:
 * - 10+ concurrent processes
 * - 10+ concurrent terminals
 * - 100+ rapid search queries
 * - Memory usage tracking
 * - Event throughput measurement
 */

import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { processManager } from '../services/processManager';
import { terminalService } from '../services/terminalService';
import { searchService } from '../services/searchService';
import { setupStudioHandlers } from '../services/websocket/studioWebSocketHandler';
import { initializeStudioEventBridge } from '../services/websocket/studioEventBridge';
import * as crypto from 'crypto';
import * as path from 'path';

// Test configuration
const TEST_PROJECT_ID = 'stress-test-project';
const TEST_PROJECT_PATH = process.cwd();

// Performance metrics
interface Metrics {
  processSpawnTime: number[];
  terminalSpawnTime: number[];
  searchQueryTime: number[];
  eventDeliveryTime: number[];
  totalEvents: number;
  peakMemoryUsage: number;
  testDuration: number;
}

const metrics: Metrics = {
  processSpawnTime: [],
  terminalSpawnTime: [],
  searchQueryTime: [],
  eventDeliveryTime: [],
  totalEvents: 0,
  peakMemoryUsage: 0,
  testDuration: 0,
};

// Helper: Get memory usage
function getMemoryUsage(): number {
  const usage = process.memoryUsage();
  return Math.round(usage.heapUsed / 1024 / 1024); // MB
}

// Helper: Measure execution time
async function measure<T>(fn: () => Promise<T>): Promise<{ result: T; duration: number }> {
  const start = Date.now();
  const result = await fn();
  const duration = Date.now() - start;
  return { result, duration };
}

// Helper: Wait for duration
function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runStressTests() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║         Phase 2 Stress Test - Performance Testing             ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  const testStartTime = Date.now();
  const initialMemory = getMemoryUsage();
  console.log(`📊 Initial memory usage: ${initialMemory} MB\n`);

  // Setup WebSocket server
  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  io.on('connection', (socket) => {
    setupStudioHandlers(socket);
  });

  initializeStudioEventBridge(io);

  const port = 39000 + Math.floor(Math.random() * 1000);
  await new Promise<void>((resolve) => {
    httpServer.listen(port, () => {
      console.log(`✓ WebSocket server started on port ${port}\n`);
      resolve();
    });
  });

  // Connect client
  const client: ClientSocket = ioClient(`http://localhost:${port}`, {
    reconnection: false,
    transports: ['websocket'],
  });

  await new Promise<void>((resolve) => {
    client.on('connect', () => {
      console.log(`✓ WebSocket client connected\n`);
      resolve();
    });
  });

  client.emit('studio:join', { projectId: TEST_PROJECT_ID });

  // Track all events
  client.onAny((eventName) => {
    metrics.totalEvents++;
  });

  try {
    // ═══════════════════════════════════════════════════════════════
    // STRESS TEST 1: Concurrent Process Spawning (10 processes)
    // ═══════════════════════════════════════════════════════════════
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('STRESS TEST 1: Concurrent Process Spawning (10 processes)');
    console.log('═══════════════════════════════════════════════════════════════\n');

    const processPromises: Promise<any>[] = [];
    const processIds: string[] = [];

    for (let i = 0; i < 10; i++) {
      const processId = crypto.randomUUID();
      processIds.push(processId);

      const promise = measure(async () => {
        return await processManager.startProcess({
          id: processId,
          projectId: `${TEST_PROJECT_ID}-${i}`, // Unique project ID per process
          type: 'TEST',
          command: 'echo',
          args: [`Process ${i + 1} output`],
          cwd: TEST_PROJECT_PATH,
        });
      });

      processPromises.push(promise);
    }

    const processResults = await Promise.all(processPromises);
    processResults.forEach(({ duration }, i) => {
      metrics.processSpawnTime.push(duration);
      console.log(`  ✓ Process ${i + 1}: spawned in ${duration}ms`);
    });

    const avgProcessSpawn = (metrics.processSpawnTime.reduce((a, b) => a + b, 0) / metrics.processSpawnTime.length).toFixed(2);
    console.log(`\n  📊 Average spawn time: ${avgProcessSpawn}ms`);
    console.log(`  📊 Memory after spawning: ${getMemoryUsage()} MB`);

    // Wait for processes to complete
    await wait(1000);

    // Stop all processes
    for (const processId of processIds) {
      await processManager.stopProcess(processId, 'SIGTERM');
    }
    console.log(`  ✓ All processes stopped\n`);

    // ═══════════════════════════════════════════════════════════════
    // STRESS TEST 2: Concurrent Terminal Creation (10 terminals)
    // ═══════════════════════════════════════════════════════════════
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('STRESS TEST 2: Concurrent Terminal Creation (10 terminals)');
    console.log('═══════════════════════════════════════════════════════════════\n');

    const terminalPromises: Promise<any>[] = [];
    const terminalIds: string[] = [];

    for (let i = 0; i < 10; i++) {
      const terminalId = crypto.randomUUID();
      terminalIds.push(terminalId);

      const promise = measure(async () => {
        return await terminalService.createTerminal({
          id: terminalId,
          projectId: TEST_PROJECT_ID,
          name: `Stress Terminal ${i + 1}`,
          cwd: TEST_PROJECT_PATH,
          cols: 80,
          rows: 24,
        });
      });

      terminalPromises.push(promise);
    }

    const terminalResults = await Promise.all(terminalPromises);
    terminalResults.forEach(({ result, duration }, i) => {
      metrics.terminalSpawnTime.push(duration);
      console.log(`  ✓ Terminal ${i + 1}: spawned in ${duration}ms (PID: ${result.pid})`);
    });

    const avgTerminalSpawn = (metrics.terminalSpawnTime.reduce((a, b) => a + b, 0) / metrics.terminalSpawnTime.length).toFixed(2);
    console.log(`\n  📊 Average spawn time: ${avgTerminalSpawn}ms`);
    console.log(`  📊 Memory after spawning: ${getMemoryUsage()} MB`);

    // Send commands to all terminals concurrently
    console.log('\n  📤 Sending commands to all terminals...');
    for (let i = 0; i < terminalIds.length; i++) {
      terminalService.writeInput(terminalIds[i], `echo "Stress test terminal ${i + 1}"\n`);
    }

    await wait(1000);

    // Kill all terminals
    for (const terminalId of terminalIds) {
      await terminalService.killTerminal(terminalId);
    }
    console.log(`  ✓ All terminals killed\n`);

    // ═══════════════════════════════════════════════════════════════
    // STRESS TEST 3: Rapid Search Queries (100 queries)
    // ═══════════════════════════════════════════════════════════════
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('STRESS TEST 3: Rapid Search Queries (100 queries)');
    console.log('═══════════════════════════════════════════════════════════════\n');

    const searchQueries = [
      'import',
      'export',
      'function',
      'const',
      'async',
      'await',
      'interface',
      'type',
      'class',
      'return',
    ];

    const searchPromises: Promise<any>[] = [];

    for (let i = 0; i < 100; i++) {
      const query = searchQueries[i % searchQueries.length];
      
      const promise = measure(async () => {
        return await searchService.searchFiles(
          {
            query,
            caseSensitive: false,
            regex: false,
            maxResults: 10,
            scope: 'ALL_FILES' as any,
          },
          TEST_PROJECT_PATH
        );
      });

      searchPromises.push(promise);
    }

    const searchResults = await Promise.all(searchPromises);
    
    let totalMatches = 0;
    let cachedCount = 0;
    searchResults.forEach(({ result, duration }) => {
      metrics.searchQueryTime.push(duration);
      totalMatches += result.totalMatches;
      if (result.cached) cachedCount++;
    });

    const avgSearchTime = (metrics.searchQueryTime.reduce((a, b) => a + b, 0) / metrics.searchQueryTime.length).toFixed(2);
    const cacheHitRate = ((cachedCount / searchResults.length) * 100).toFixed(1);
    
    console.log(`  ✓ Completed 100 search queries`);
    console.log(`  📊 Total matches: ${totalMatches}`);
    console.log(`  📊 Average query time: ${avgSearchTime}ms`);
    console.log(`  📊 Cache hit rate: ${cacheHitRate}%`);
    console.log(`  📊 Memory after searching: ${getMemoryUsage()} MB\n`);

    // ═══════════════════════════════════════════════════════════════
    // STRESS TEST 4: Mixed Concurrent Operations
    // ═══════════════════════════════════════════════════════════════
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('STRESS TEST 4: Mixed Concurrent Operations');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log('  📤 Starting 5 processes + 5 terminals + 20 searches...');

    const mixedPromises: Promise<any>[] = [];

    // 5 processes
    for (let i = 0; i < 5; i++) {
      mixedPromises.push(
        processManager.startProcess({
          id: crypto.randomUUID(),
          projectId: `${TEST_PROJECT_ID}-mixed-${i}`, // Unique project ID
          type: 'TEST',
          command: 'echo',
          args: [`Mixed test ${i}`],
          cwd: TEST_PROJECT_PATH,
        })
      );
    }

    // 5 terminals
    for (let i = 0; i < 5; i++) {
      mixedPromises.push(
        terminalService.createTerminal({
          id: crypto.randomUUID(),
          projectId: TEST_PROJECT_ID,
          name: `Mixed Terminal ${i}`,
          cwd: TEST_PROJECT_PATH,
          cols: 80,
          rows: 24,
        })
      );
    }

    // 20 searches
    for (let i = 0; i < 20; i++) {
      mixedPromises.push(
        searchService.searchFiles(
          {
            query: 'test',
            caseSensitive: false,
            regex: false,
            maxResults: 10,
            scope: 'ALL_FILES' as any,
          },
          TEST_PROJECT_PATH
        )
      );
    }

    await Promise.all(mixedPromises);
    console.log(`  ✓ All 30 concurrent operations completed`);
    console.log(`  📊 Memory after mixed ops: ${getMemoryUsage()} MB\n`);

    // ═══════════════════════════════════════════════════════════════
    // STRESS TEST 5: Event Throughput
    // ═══════════════════════════════════════════════════════════════
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('STRESS TEST 5: Event Throughput');
    console.log('═══════════════════════════════════════════════════════════════\n');

    let eventCount = 0;
    const eventPromise = new Promise<void>((resolve) => {
      client.onAny(() => {
        eventCount++;
      });

      setTimeout(() => resolve(), 2000);
    });

    // Spawn 10 processes that produce output
    const throughputProcesses: string[] = [];
    for (let i = 0; i < 10; i++) {
      const processId = crypto.randomUUID();
      throughputProcesses.push(processId);
      
      await processManager.startProcess({
        id: processId,
        projectId: `${TEST_PROJECT_ID}-throughput-${i}`, // Unique project ID
        type: 'TEST',
        command: 'sh',
        args: ['-c', 'for i in 1 2 3 4 5; do echo "Line $i"; done'],
        cwd: TEST_PROJECT_PATH,
      });
    }

    await eventPromise;

    console.log(`  ✓ Received ${eventCount} WebSocket events in 2 seconds`);
    console.log(`  📊 Event throughput: ${(eventCount / 2).toFixed(0)} events/second\n`);

    // Cleanup
    for (const processId of throughputProcesses) {
      await processManager.stopProcess(processId, 'SIGTERM');
    }

    // ═══════════════════════════════════════════════════════════════
    // FINAL METRICS
    // ═══════════════════════════════════════════════════════════════
    metrics.testDuration = Date.now() - testStartTime;
    metrics.peakMemoryUsage = getMemoryUsage();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('FINAL METRICS');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log('Process Spawning:');
    console.log(`  Average: ${(metrics.processSpawnTime.reduce((a, b) => a + b, 0) / metrics.processSpawnTime.length).toFixed(2)}ms`);
    console.log(`  Min: ${Math.min(...metrics.processSpawnTime)}ms`);
    console.log(`  Max: ${Math.max(...metrics.processSpawnTime)}ms`);

    console.log('\nTerminal Spawning:');
    console.log(`  Average: ${(metrics.terminalSpawnTime.reduce((a, b) => a + b, 0) / metrics.terminalSpawnTime.length).toFixed(2)}ms`);
    console.log(`  Min: ${Math.min(...metrics.terminalSpawnTime)}ms`);
    console.log(`  Max: ${Math.max(...metrics.terminalSpawnTime)}ms`);

    console.log('\nSearch Queries:');
    console.log(`  Average: ${(metrics.searchQueryTime.reduce((a, b) => a + b, 0) / metrics.searchQueryTime.length).toFixed(2)}ms`);
    console.log(`  Min: ${Math.min(...metrics.searchQueryTime)}ms`);
    console.log(`  Max: ${Math.max(...metrics.searchQueryTime)}ms`);

    console.log('\nMemory Usage:');
    console.log(`  Initial: ${initialMemory} MB`);
    console.log(`  Peak: ${metrics.peakMemoryUsage} MB`);
    console.log(`  Delta: +${metrics.peakMemoryUsage - initialMemory} MB`);

    console.log('\nTest Duration:');
    console.log(`  Total: ${(metrics.testDuration / 1000).toFixed(2)}s`);
    console.log(`  Total Events: ${metrics.totalEvents}`);

    // ═══════════════════════════════════════════════════════════════
    // CLEANUP
    // ═══════════════════════════════════════════════════════════════
    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('CLEANUP');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Kill all remaining terminals and processes
    const allTerminals = terminalService.getProjectTerminals(TEST_PROJECT_ID);
    for (const terminal of allTerminals) {
      await terminalService.killTerminal(terminal.id);
    }
    console.log(`  ✓ Killed ${allTerminals.length} remaining terminals`);

    const allProcesses = processManager.getProjectProcesses(TEST_PROJECT_ID);
    for (const proc of allProcesses) {
      await processManager.stopProcess(proc.id, 'SIGTERM');
    }
    console.log(`  ✓ Stopped ${allProcesses.length} remaining processes`);

    // Clear search cache
    searchService.clearCache();
    console.log(`  ✓ Cleared search cache`);

    client.disconnect();
    console.log(`  ✓ Disconnected WebSocket client`);

    await new Promise<void>((resolve) => {
      httpServer.close(() => {
        console.log(`  ✓ Closed WebSocket server`);
        resolve();
      });
    });

    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║              STRESS TEST COMPLETED! ✅                         ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');

    console.log('Performance Summary:');
    console.log(`  ✓ Process spawning: ${(metrics.processSpawnTime.reduce((a, b) => a + b, 0) / metrics.processSpawnTime.length).toFixed(2)}ms avg`);
    console.log(`  ✓ Terminal spawning: ${(metrics.terminalSpawnTime.reduce((a, b) => a + b, 0) / metrics.terminalSpawnTime.length).toFixed(2)}ms avg`);
    console.log(`  ✓ Search queries: ${(metrics.searchQueryTime.reduce((a, b) => a + b, 0) / metrics.searchQueryTime.length).toFixed(2)}ms avg`);
    console.log(`  ✓ Memory delta: +${metrics.peakMemoryUsage - initialMemory} MB`);
    console.log(`  ✓ Total events: ${metrics.totalEvents}`);
    console.log(`  ✓ Test duration: ${(metrics.testDuration / 1000).toFixed(2)}s`);

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Stress test failed:', error);
    process.exit(1);
  }
}

// Run tests
runStressTests();
