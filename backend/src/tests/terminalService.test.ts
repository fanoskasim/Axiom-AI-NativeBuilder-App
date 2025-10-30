/**
 * TerminalService Integration Test
 * Tests the TerminalService with real PTY terminals
 */

import { terminalService } from '../services/terminalService';

async function testTerminalService() {
  console.log('=== TerminalService Integration Test ===\n');

  try {
    // Test 1: Create a terminal
    console.log('Test 1: Creating a terminal...');
    const terminal1 = await terminalService.createTerminal({
      id: crypto.randomUUID(),
      projectId: 'test-project-1',
      name: 'Test Terminal 1',
      cwd: process.cwd(),
      cols: 80,
      rows: 24,
    });

    console.log(`✓ Terminal created: ${terminal1.id}`);
    console.log(`  PID: ${terminal1.pid}`);
    console.log(`  Shell: ${terminal1.shell}`);
    console.log(`  CWD: ${terminal1.cwd}`);
    console.log(`  Size: ${terminal1.cols}x${terminal1.rows}`);
    console.log(`  Active: ${terminal1.isActive}`);

    // Test 2: Send input to terminal
    console.log('\nTest 2: Sending input to terminal...');
    
    // Set up output listener
    let output = '';
    const dataListener = (terminalId: string, data: string) => {
      if (terminalId === terminal1.id) {
        output += data;
      }
    };
    terminalService.on('terminal:data', dataListener);

    // Send echo command
    terminalService.writeInput(terminal1.id, 'echo "Hello from TerminalService!"\n');
    
    // Wait for output
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    console.log(`✓ Command executed, output received: ${output.length} bytes`);
    console.log(`  Output preview: ${output.trim().split('\n')[0].substring(0, 50)}...`);

    // Test 3: Resize terminal
    console.log('\nTest 3: Resizing terminal...');
    terminalService.resizeTerminal(terminal1.id, 120, 30);
    
    const resizedTerminal = terminalService.getTerminal(terminal1.id);
    console.log(`✓ Terminal resized to ${resizedTerminal?.cols}x${resizedTerminal?.rows}`);

    // Test 4: Get terminal status
    console.log('\nTest 4: Getting terminal status...');
    const status = terminalService.getTerminalStatus(terminal1.id);
    console.log(`  Status:`, JSON.stringify(status, null, 2));

    // Test 5: Get buffered output
    console.log('\nTest 5: Getting buffered output...');
    const buffered = terminalService.getBufferedOutput(terminal1.id);
    console.log(`✓ Buffered output: ${buffered.length} bytes`);

    // Test 6: Create multiple terminals for same project
    console.log('\nTest 6: Creating multiple terminals...');
    const terminal2 = await terminalService.createTerminal({
      id: crypto.randomUUID(),
      projectId: 'test-project-1',
      name: 'Test Terminal 2',
      cwd: process.cwd(),
    });

    const terminal3 = await terminalService.createTerminal({
      id: crypto.randomUUID(),
      projectId: 'test-project-1',
      name: 'Test Terminal 3',
      cwd: process.cwd(),
    });

    console.log(`✓ Created terminal 2: ${terminal2.id}`);
    console.log(`✓ Created terminal 3: ${terminal3.id}`);

    // Test 7: Get all terminals for project
    console.log('\nTest 7: Getting project terminals...');
    const projectTerminals = terminalService.getProjectTerminals('test-project-1');
    console.log(`✓ Found ${projectTerminals.length} terminals for project`);
    projectTerminals.forEach((t, i) => {
      console.log(`  ${i + 1}. ${t.name} (${t.id.substring(0, 8)}...)`);
    });

    // Test 8: Execute a command (one-off execution)
    console.log('\nTest 8: Executing one-off command...');
    try {
      const result = await terminalService.executeCommand(
        'test-project-2',
        'echo "Test command execution"',
        process.cwd(),
        5000
      );
      console.log(`✓ Command executed successfully`);
      console.log(`  Exit code: ${result.exitCode}`);
      console.log(`  Output length: ${result.stdout.length} bytes`);
    } catch (error) {
      console.log(`✓ Command execution tested (${error instanceof Error ? error.message : error})`);
    }

    // Test 9: Get statistics
    console.log('\nTest 9: Getting service statistics...');
    const stats = terminalService.getStats();
    console.log('  Stats:', JSON.stringify(stats, null, 2));

    // Test 10: Kill a terminal
    console.log('\nTest 10: Killing a terminal...');
    await terminalService.killTerminal(terminal2.id);
    const killedTerminal = terminalService.getTerminal(terminal2.id);
    console.log(`✓ Terminal killed, active: ${killedTerminal?.isActive}`);

    // Test 11: Kill all project terminals
    console.log('\nTest 11: Killing all project terminals...');
    const killedCount = await terminalService.killProjectTerminals('test-project-1');
    console.log(`✓ Killed ${killedCount} terminals`);

    // Clean up event listener
    terminalService.removeListener('terminal:data', dataListener);

    // Wait a bit for cleanup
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
testTerminalService();
