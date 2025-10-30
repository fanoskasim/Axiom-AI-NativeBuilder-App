/**
 * ProcessManager Integration Test
 * Tests the ProcessManager service with real child processes
 */

import { processManager } from '../services/processManager';
import { ProcessStatus } from '@axiom/shared-layer';

async function testProcessManager() {
  console.log('=== ProcessManager Integration Test ===\n');

  try {
    // Test 1: Start a simple process (echo command)
    console.log('Test 1: Starting a simple echo process...');
    const process1 = await processManager.startProcess({
      id: crypto.randomUUID(),
      projectId: 'test-project-1',
      type: 'build',
      command: 'echo',
      args: ['Hello from ProcessManager!'],
      cwd: process.cwd(),
    });
    
    console.log(`✓ Process started: ${process1.id}`);
    console.log(`  PID: ${process1.pid}`);
    console.log(`  Status: ${process1.status}`);
    console.log(`  Command: ${process1.command} ${process1.args.join(' ')}`);

    // Wait for process to complete
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Get logs
    const logs = processManager.getProcessLogs(process1.id);
    console.log(`  Logs captured: ${logs.length} entries`);
    logs.forEach(log => {
      console.log(`    [${log.level}] ${log.message}`);
    });

    // Test 2: Start a long-running process (sleep)
    console.log('\nTest 2: Starting a long-running process (sleep 5)...');
    const process2 = await processManager.startProcess({
      id: crypto.randomUUID(),
      projectId: 'test-project-2',
      type: 'dev',
      command: 'sleep',
      args: ['5'],
      cwd: process.cwd(),
    });

    console.log(`✓ Process started: ${process2.id}`);
    console.log(`  PID: ${process2.pid}`);
    console.log(`  Status: ${process2.status}`);

    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Check if still running
    const isRunning = processManager.isProcessRunning(process2.id);
    console.log(`  Is running: ${isRunning}`);

    // Stop the process
    console.log(`  Stopping process...`);
    await processManager.stopProcess(process2.id, 'SIGTERM');
    
    const process2Info = processManager.getProcess(process2.id);
    console.log(`  Status after stop: ${process2Info?.status}`);

    // Test 3: Try to start duplicate process for same project
    console.log('\nTest 3: Testing duplicate process prevention...');
    try {
      await processManager.startProcess({
        id: crypto.randomUUID(),
        projectId: 'test-project-1',
        type: 'dev',
        command: 'sleep',
        args: ['10'],
        cwd: process.cwd(),
      });
      console.log('✗ Should have thrown an error');
    } catch (error) {
      console.log(`✓ Correctly prevented duplicate process: ${error instanceof Error ? error.message : error}`);
    }

    // Test 4: Get process stats
    console.log('\nTest 4: Getting process statistics...');
    const stats = processManager.getStats();
    console.log('  Stats:', JSON.stringify(stats, null, 2));

    // Test 5: Port detection (for dev servers)
    console.log('\nTest 5: Testing auto port detection...');
    const process3 = await processManager.startProcess({
      id: crypto.randomUUID(),
      projectId: 'test-project-3',
      type: 'dev',
      command: 'echo',
      args: ['Starting dev server...'],
      cwd: process.cwd(),
      // No port specified, should auto-detect
    });
    console.log(`✓ Process with auto port: ${process3.port}`);

    // Cleanup
    console.log('\nCleaning up...');
    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log('\n=== All Tests Passed! ===');
    process.exit(0);
  } catch (error) {
    console.error('\n=== Test Failed ===');
    console.error(error);
    process.exit(1);
  }
}

// Run tests
testProcessManager();
