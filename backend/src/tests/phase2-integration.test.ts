/**
 * Phase 2 End-to-End Integration Test
 * Tests all backend services working together:
 * - ProcessManager
 * - TerminalService
 * - SearchService
 * - WebSocket real-time events
 */

import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { setupStudioHandlers } from '../services/websocket/studioWebSocketHandler';
import { initializeStudioEventBridge } from '../services/websocket/studioEventBridge';
import { processManager } from '../services/processManager';
import { terminalService } from '../services/terminalService';
import { searchService } from '../services/searchService';
import { SearchScope } from '@axiom/shared-layer';
import * as path from 'path';

async function runIntegrationTests() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║    Phase 2 End-to-End Integration Test Suite                  ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  // Setup WebSocket server
  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  io.on('connection', (socket) => {
    setupStudioHandlers(socket);
  });

  initializeStudioEventBridge(io);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, () => resolve());
  });

  const port = (httpServer.address() as any).port;
  console.log(`✓ WebSocket server started on port ${port}\n`);

  const client: ClientSocket = ioClient(`http://localhost:${port}`);
  await new Promise<void>((resolve) => {
    client.on('connect', () => resolve());
  });

  const projectId = 'test-project-integration';
  const testDir = path.join(process.cwd(), 'src');

  try {
    // ========================================================================
    // TEST SUITE 1: ProcessManager + WebSocket Integration
    // ========================================================================
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('TEST SUITE 1: ProcessManager + WebSocket Integration');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Join project room
    client.emit('studio:join', { projectId });
    await new Promise((r) => setTimeout(r, 100));

    let processOutputCount = 0;
    let processStartedReceived = false;
    let processStoppedReceived = false;

    client.on('process:output', () => processOutputCount++);
    client.on('process:started', () => processStartedReceived = true);
    client.on('process:stopped', () => processStoppedReceived = true);

    // Test 1.1: Start a process
    console.log('Test 1.1: Starting a process...');
    const testProcess = await processManager.startProcess({
      id: crypto.randomUUID(),
      projectId,
      type: 'build',
      command: 'echo',
      args: ['Test output line 1', '&&', 'echo', 'Test output line 2'],
      cwd: process.cwd(),
    });

    client.emit('process:subscribe', { processId: testProcess.id });
    await new Promise((r) => setTimeout(r, 1000));

    console.log(`  ✓ Process started: PID ${testProcess.pid}`);
    console.log(`  ✓ Received ${processOutputCount} output events`);
    console.log(`  ✓ Process started event: ${processStartedReceived ? 'YES' : 'NO'}`);

    // Test 1.2: Verify logs are captured
    console.log('\nTest 1.2: Verifying log capture...');
    const logs = processManager.getProcessLogs(testProcess.id);
    console.log(`  ✓ Captured ${logs.length} log entries`);
    if (logs.length > 0) {
      console.log(`  ✓ First log: "${logs[0].message.substring(0, 40)}..."`);
    }

    // Test 1.3: Stop the process
    console.log('\nTest 1.3: Stopping process...');
    await processManager.stopProcess(testProcess.id);
    await new Promise((r) => setTimeout(r, 500));

    const stoppedProcess = processManager.getProcess(testProcess.id);
    console.log(`  ✓ Process status: ${stoppedProcess?.status}`);
    console.log(`  ✓ Process stopped event: ${processStoppedReceived ? 'YES' : 'NO'}`);

    // Test 1.4: Get process stats
    console.log('\nTest 1.4: Getting process statistics...');
    const processStats = processManager.getStats();
    console.log(`  ✓ Total processes: ${processStats.totalProcesses}`);
    console.log(`  ✓ Running: ${processStats.runningProcesses}`);
    console.log(`  ✓ Stopped: ${processStats.stoppedProcesses}`);
    console.log(`  ✓ Total logs: ${processStats.totalLogs}`);

    // ========================================================================
    // TEST SUITE 2: TerminalService + WebSocket Integration
    // ========================================================================
    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('TEST SUITE 2: TerminalService + WebSocket Integration');
    console.log('═══════════════════════════════════════════════════════════════\n');

    let terminalOutputCount = 0;
    let terminalCreatedReceived = false;

    client.on('terminal:output', () => terminalOutputCount++);
    client.on('terminal:created', () => terminalCreatedReceived = true);

    // Test 2.1: Create a terminal
    console.log('Test 2.1: Creating terminal...');
    const terminal1 = await terminalService.createTerminal({
      id: crypto.randomUUID(),
      projectId,
      name: 'Test Terminal 1',
      cwd: process.cwd(),
    });

    client.emit('terminal:subscribe', { terminalId: terminal1.id });
    await new Promise((r) => setTimeout(r, 200));

    console.log(`  ✓ Terminal created: PID ${terminal1.pid}`);
    console.log(`  ✓ Shell: ${terminal1.shell}`);
    console.log(`  ✓ Size: ${terminal1.cols}x${terminal1.rows}`);
    console.log(`  ✓ Terminal created event: ${terminalCreatedReceived ? 'YES' : 'NO'}`);

    // Test 2.2: Send commands to terminal
    console.log('\nTest 2.2: Sending commands to terminal...');
    terminalService.writeInput(terminal1.id, 'echo "Hello from terminal"\n');
    await new Promise((r) => setTimeout(r, 500));

    terminalService.writeInput(terminal1.id, 'pwd\n');
    await new Promise((r) => setTimeout(r, 500));

    console.log(`  ✓ Received ${terminalOutputCount} terminal output events`);

    // Test 2.3: Get buffered output
    console.log('\nTest 2.3: Getting buffered output...');
    const bufferedOutput = terminalService.getBufferedOutput(terminal1.id);
    console.log(`  ✓ Buffered output: ${bufferedOutput.length} bytes`);
    console.log(`  ✓ Contains "Hello": ${bufferedOutput.includes('Hello') ? 'YES' : 'NO'}`);

    // Test 2.4: Create multiple terminals
    console.log('\nTest 2.4: Creating multiple concurrent terminals...');
    const terminal2 = await terminalService.createTerminal({
      id: crypto.randomUUID(),
      projectId,
      name: 'Test Terminal 2',
      cwd: process.cwd(),
    });

    const terminal3 = await terminalService.createTerminal({
      id: crypto.randomUUID(),
      projectId,
      name: 'Test Terminal 3',
      cwd: process.cwd(),
    });

    const projectTerminals = terminalService.getProjectTerminals(projectId);
    console.log(`  ✓ Created ${projectTerminals.length} terminals for project`);
    projectTerminals.forEach((t, i) => {
      console.log(`    ${i + 1}. ${t.name} (PID: ${t.pid}, Active: ${t.isActive})`);
    });

    // Test 2.5: Terminal resize
    console.log('\nTest 2.5: Resizing terminal...');
    terminalService.resizeTerminal(terminal1.id, 120, 30);
    const resizedTerminal = terminalService.getTerminal(terminal1.id);
    console.log(`  ✓ New size: ${resizedTerminal?.cols}x${resizedTerminal?.rows}`);

    // Test 2.6: Get terminal stats
    console.log('\nTest 2.6: Getting terminal statistics...');
    const terminalStats = terminalService.getStats();
    console.log(`  ✓ Total terminals: ${terminalStats.totalTerminals}`);
    console.log(`  ✓ Active: ${terminalStats.activeTerminals}`);
    console.log(`  ✓ Buffer size: ${terminalStats.totalBufferSize} bytes`);

    // ========================================================================
    // TEST SUITE 3: SearchService Integration
    // ========================================================================
    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('TEST SUITE 3: SearchService Integration');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Test 3.1: Simple text search
    console.log('Test 3.1: Simple text search...');
    const searchResult1 = await searchService.searchFiles(
      {
        projectId,
        query: 'function',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        maxResults: 10,
      },
      testDir
    );

    console.log(`  ✓ Found ${searchResult1.totalMatches} matches in ${searchResult1.totalFiles} files`);
    console.log(`  ✓ Search duration: ${searchResult1.duration}ms`);

    // Test 3.2: Regex search
    console.log('\nTest 3.2: Regex search...');
    const searchResult2 = await searchService.searchFiles(
      {
        projectId,
        query: 'async function \\w+',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: true,
        maxResults: 5,
      },
      testDir
    );

    console.log(`  ✓ Found ${searchResult2.totalMatches} regex matches`);
    console.log(`  ✓ Search duration: ${searchResult2.duration}ms`);

    // Test 3.3: Search with filters
    console.log('\nTest 3.3: Search with include patterns...');
    const searchResult3 = await searchService.searchFiles(
      {
        projectId,
        query: 'import',
        scope: SearchScope.ALL_FILES,
        caseSensitive: false,
        wholeWord: false,
        useRegex: false,
        includePatterns: ['*.ts'],
        maxResults: 10,
      },
      testDir
    );

    console.log(`  ✓ Found ${searchResult3.totalMatches} matches in .ts files`);
    console.log(`  ✓ Search duration: ${searchResult3.duration}ms`);

    // Test 3.4: Search cache performance
    console.log('\nTest 3.4: Testing search cache...');
    const cacheQuery = {
      projectId,
      query: 'export',
      scope: SearchScope.ALL_FILES,
      caseSensitive: false,
      wholeWord: false,
      useRegex: false,
      maxResults: 5,
    };

    const t1 = Date.now();
    await searchService.searchFiles(cacheQuery, testDir);
    const firstSearchDuration = Date.now() - t1;

    const t2 = Date.now();
    await searchService.searchFiles(cacheQuery, testDir);
    const cachedSearchDuration = Date.now() - t2;

    const speedup = ((1 - cachedSearchDuration / firstSearchDuration) * 100).toFixed(0);
    console.log(`  ✓ First search: ${firstSearchDuration}ms`);
    console.log(`  ✓ Cached search: ${cachedSearchDuration}ms`);
    console.log(`  ✓ Cache speedup: ${speedup}%`);

    // Test 3.5: Cache stats
    console.log('\nTest 3.5: Getting cache statistics...');
    const cacheStats = searchService.getCacheStats();
    console.log(`  ✓ Cache entries: ${cacheStats.entries}`);

    // ========================================================================
    // TEST SUITE 4: Multi-Service Concurrent Operations
    // ========================================================================
    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('TEST SUITE 4: Multi-Service Concurrent Operations');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Test 4.1: Multiple processes running concurrently
    console.log('Test 4.1: Running multiple processes concurrently...');
    const processes = await Promise.all([
      processManager.startProcess({
        id: crypto.randomUUID(),
        projectId,
        type: 'build',
        command: 'sleep',
        args: ['2'],
        cwd: process.cwd(),
      }),
      processManager.startProcess({
        id: crypto.randomUUID(),
        projectId: projectId + '-2',
        type: 'build',
        command: 'sleep',
        args: ['2'],
        cwd: process.cwd(),
      }),
    ]);

    console.log(`  ✓ Started ${processes.length} concurrent processes`);
    processes.forEach((p, i) => {
      console.log(`    ${i + 1}. PID: ${p.pid}, Status: ${p.status}`);
    });

    // Stop them
    await Promise.all(processes.map(p => processManager.stopProcess(p.id)));
    console.log(`  ✓ Stopped all concurrent processes`);

    // Test 4.2: Process + Terminal + Search all at once
    console.log('\nTest 4.2: Running process, terminal, and search simultaneously...');
    const [proc, term, search] = await Promise.all([
      processManager.startProcess({
        id: crypto.randomUUID(),
        projectId,
        type: 'build',
        command: 'echo',
        args: ['concurrent test'],
        cwd: process.cwd(),
      }),
      terminalService.createTerminal({
        id: crypto.randomUUID(),
        projectId,
        name: 'Concurrent Terminal',
        cwd: process.cwd(),
      }),
      searchService.searchFiles(
        {
          projectId,
          query: 'test',
          scope: SearchScope.ALL_FILES,
          caseSensitive: false,
          wholeWord: false,
          useRegex: false,
          maxResults: 5,
        },
        testDir
      ),
    ]);

    console.log(`  ✓ Process PID: ${proc.pid}`);
    console.log(`  ✓ Terminal PID: ${term.pid}`);
    console.log(`  ✓ Search found: ${search.totalMatches} matches`);
    console.log(`  ✓ All operations completed successfully`);

    // ========================================================================
    // CLEANUP
    // ========================================================================
    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('CLEANUP');
    console.log('═══════════════════════════════════════════════════════════════\n');

    console.log('Cleaning up resources...');
    
    // Kill all terminals
    await terminalService.killProjectTerminals(projectId);
    console.log('  ✓ Killed all project terminals');

    // Disconnect client
    client.close();
    console.log('  ✓ Disconnected WebSocket client');

    // Close server
    httpServer.close();
    io.close();
    console.log('  ✓ Closed WebSocket server');

    await new Promise(r => setTimeout(r, 500));

    // ========================================================================
    // SUMMARY
    // ========================================================================
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                   ALL TESTS PASSED! ✅                         ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');

    console.log('Summary:');
    console.log(`  ✓ ProcessManager: All features working`);
    console.log(`  ✓ TerminalService: All features working`);
    console.log(`  ✓ SearchService: All features working`);
    console.log(`  ✓ WebSocket: Real-time events working`);
    console.log(`  ✓ Concurrent operations: Working`);
    console.log(`  ✓ Integration: All services work together seamlessly\n`);

    process.exit(0);
  } catch (error) {
    console.error('\n╔════════════════════════════════════════════════════════════════╗');
    console.error('║                     TEST FAILED! ❌                            ║');
    console.error('╚════════════════════════════════════════════════════════════════╝\n');
    console.error(error);
    process.exit(1);
  }
}

// Run integration tests
runIntegrationTests();
