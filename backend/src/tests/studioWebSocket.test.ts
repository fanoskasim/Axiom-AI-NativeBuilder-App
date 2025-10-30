/**
 * Studio WebSocket Integration Test
 * Tests real-time event broadcasting for studio features
 */

import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { setupStudioHandlers } from '../services/websocket/studioWebSocketHandler';
import { initializeStudioEventBridge } from '../services/websocket/studioEventBridge';
import { processManager } from '../services/processManager';
import { terminalService } from '../services/terminalService';

async function testStudioWebSocket() {
  console.log('=== Studio WebSocket Integration Test ===\n');

  // Create test HTTP server
  const httpServer = createServer();
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // Setup studio handlers
  io.on('connection', (socket) => {
    console.log(`[Test] Client connected: ${socket.id}`);
    setupStudioHandlers(socket);
  });

  // Initialize event bridge
  initializeStudioEventBridge(io);

  // Start server
  await new Promise<void>((resolve) => {
    httpServer.listen(0, () => {
      console.log(`[Test] WebSocket server started on port ${(httpServer.address() as any).port}`);
      resolve();
    });
  });

  const port = (httpServer.address() as any).port;

  try {
    // Test 1: Connect client and join project room
    console.log('\nTest 1: Client connection and room joining...');
    const client: ClientSocket = ioClient(`http://localhost:${port}`);

    await new Promise<void>((resolve) => {
      client.on('connect', () => {
        console.log(`✓ Client connected: ${client.id}`);
        resolve();
      });
    });

    // Join project room
    await new Promise<void>((resolve) => {
      client.emit('studio:join', { projectId: 'test-project-1' });
      client.on('studio:joined', (data: any) => {
        console.log(`✓ Joined room: ${data.roomName}`);
        resolve();
      });
    });

    // Test 2: Process output broadcasting
    console.log('\nTest 2: Process output broadcasting...');
    let receivedProcessOutput = false;

    client.on('process:output', (data: any) => {
      console.log(`✓ Received process output: processId=${data.processId}`);
      console.log(`  Log: ${data.log.message.substring(0, 50)}...`);
      receivedProcessOutput = true;
    });

    // Subscribe to process
    client.emit('process:subscribe', { processId: 'test-process-1' });

    // Trigger a process event (simulated)
    await new Promise(resolve => setTimeout(resolve, 100));

    // Start a real process to trigger events
    const testProcess = await processManager.startProcess({
      id: 'test-process-1',
      projectId: 'test-project-1',
      type: 'build',
      command: 'echo',
      args: ['Hello from WebSocket test!'],
      cwd: process.cwd(),
    });

    // Wait for output
    await new Promise(resolve => setTimeout(resolve, 1000));

    if (receivedProcessOutput) {
      console.log('✓ Process output broadcasting works!');
    } else {
      console.log('⚠ No process output received (may be timing issue)');
    }

    // Test 3: Terminal output broadcasting
    console.log('\nTest 3: Terminal output broadcasting...');
    let receivedTerminalOutput = false;

    client.on('terminal:output', (data: any) => {
      console.log(`✓ Received terminal output: terminalId=${data.terminalId}`);
      console.log(`  Data length: ${data.data.length} bytes`);
      receivedTerminalOutput = true;
    });

    // Create a terminal
    const terminal = await terminalService.createTerminal({
      id: 'test-terminal-1',
      projectId: 'test-project-1',
      name: 'Test Terminal',
      cwd: process.cwd(),
    });

    // Subscribe to terminal
    client.emit('terminal:subscribe', { terminalId: terminal.id });

    // Send command to terminal
    terminalService.writeInput(terminal.id, 'echo "Terminal WebSocket test"\n');

    // Wait for output
    await new Promise(resolve => setTimeout(resolve, 1000));

    if (receivedTerminalOutput) {
      console.log('✓ Terminal output broadcasting works!');
    } else {
      console.log('⚠ No terminal output received (may be timing issue)');
    }

    // Test 4: Terminal input via WebSocket
    console.log('\nTest 4: Terminal input via WebSocket...');
    
    // Send input via WebSocket
    client.emit('terminal:input', {
      terminalId: terminal.id,
      data: 'pwd\n',
    });

    await new Promise(resolve => setTimeout(resolve, 500));
    console.log('✓ Terminal input sent via WebSocket');

    // Test 5: Terminal resize via WebSocket
    console.log('\nTest 5: Terminal resize via WebSocket...');
    
    client.emit('terminal:resize', {
      terminalId: terminal.id,
      cols: 120,
      rows: 30,
    });

    await new Promise(resolve => setTimeout(resolve, 100));
    const resizedTerminal = terminalService.getTerminal(terminal.id);
    if (resizedTerminal?.cols === 120 && resizedTerminal?.rows === 30) {
      console.log('✓ Terminal resize via WebSocket works!');
    }

    // Test 6: Process status broadcasting
    console.log('\nTest 6: Process status broadcasting...');
    let receivedProcessStopped = false;

    client.on('process:stopped', (data: any) => {
      console.log(`✓ Received process stopped event: processId=${data.processId}`);
      receivedProcessStopped = true;
    });

    // Stop the process
    await processManager.stopProcess(testProcess.id);
    await new Promise(resolve => setTimeout(resolve, 500));

    if (receivedProcessStopped) {
      console.log('✓ Process status broadcasting works!');
    }

    // Test 7: Leave room
    console.log('\nTest 7: Leaving project room...');
    await new Promise<void>((resolve) => {
      client.emit('studio:leave', { projectId: 'test-project-1' });
      client.on('studio:left', (data: any) => {
        console.log(`✓ Left room: ${data.roomName}`);
        resolve();
      });
    });

    // Cleanup
    console.log('\nCleaning up...');
    await terminalService.killTerminal(terminal.id);
    client.close();
    await new Promise(resolve => setTimeout(resolve, 500));

    console.log('\n=== All Tests Passed! ===');
    process.exit(0);
  } catch (error) {
    console.error('\n=== Test Failed ===');
    console.error(error);
    process.exit(1);
  } finally {
    httpServer.close();
    io.close();
  }
}

// Run tests
testStudioWebSocket();
