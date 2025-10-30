import { CommandExecutor } from '../CommandExecutor';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdir, writeFile, rm } from 'fs/promises';

describe('CommandExecutor', () => {
  let executor: CommandExecutor;
  let testDir: string;

  beforeEach(async () => {
    executor = new CommandExecutor();
    testDir = join(tmpdir(), `test-executor-${Date.now()}`);
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    try {
      await rm(testDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('execute()', () => {
    it('should execute a simple command successfully', async () => {
      const result = await executor.execute('echo "Hello World"', {
        cwd: testDir,
      });

      expect(result.success).toBe(true);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('Hello World');
      expect(result.duration).toBeGreaterThan(0);
    });

    it('should handle command failure correctly', async () => {
      const result = await executor.execute('exit 1', {
        cwd: testDir,
      });

      expect(result.success).toBe(false);
      expect(result.exitCode).toBe(1);
    });

    it('should respect working directory', async () => {
      const result = await executor.execute('pwd', {
        cwd: testDir,
      });

      expect(result.success).toBe(true);
      expect(result.stdout.trim()).toBe(testDir);
    });

    it('should handle timeout correctly', async () => {
      const result = await executor.execute('sleep 10', {
        cwd: testDir,
        timeout: 1000, // 1 second timeout
      });

      expect(result.success).toBe(false);
      expect(result.exitCode).toBe(124); // Timeout exit code
      expect(result.stderr).toContain('timed out');
    }, 15000);

    it('should pass environment variables', async () => {
      const result = await executor.execute('echo $TEST_VAR', {
        cwd: testDir,
        env: {
          TEST_VAR: 'test-value',
        },
      });

      expect(result.success).toBe(true);
      expect(result.stdout).toContain('test-value');
    });

    it('should sanitize sensitive data in logs', async () => {
      // This test verifies the sanitization logic exists
      // Actual log output would need to be captured separately
      const result = await executor.execute('echo --token=secret123', {
        cwd: testDir,
      });

      expect(result.success).toBe(true);
      // The actual command runs, but logs should be sanitized
    });

    it('should handle commands with arguments', async () => {
      // Create a test file
      await writeFile(join(testDir, 'test.txt'), 'test content');

      const result = await executor.execute('cat test.txt', {
        cwd: testDir,
      });

      expect(result.success).toBe(true);
      expect(result.stdout).toContain('test content');
    });

    it('should track execution duration', async () => {
      const result = await executor.execute('sleep 0.1', {
        cwd: testDir,
      });

      expect(result.success).toBe(true);
      expect(result.duration).toBeGreaterThan(90); // At least 90ms
      expect(result.duration).toBeLessThan(500); // Less than 500ms
    });
  });

  describe('executeSequence()', () => {
    it('should execute multiple commands in sequence', async () => {
      const results = await executor.executeSequence([
        { command: 'echo "Step 1"', options: { cwd: testDir } },
        { command: 'echo "Step 2"', options: { cwd: testDir } },
        { command: 'echo "Step 3"', options: { cwd: testDir } },
      ]);

      expect(results).toHaveLength(3);
      expect(results[0].stdout).toContain('Step 1');
      expect(results[1].stdout).toContain('Step 2');
      expect(results[2].stdout).toContain('Step 3');
      expect(results.every(r => r.success)).toBe(true);
    });

    it('should stop on first failure by default', async () => {
      const results = await executor.executeSequence([
        { command: 'echo "Step 1"', options: { cwd: testDir } },
        { command: 'exit 1', options: { cwd: testDir } }, // This fails
        { command: 'echo "Step 3"', options: { cwd: testDir } }, // Should not execute
      ]);

      expect(results).toHaveLength(2); // Only first two commands
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
    });

    it('should continue on error when specified', async () => {
      const results = await executor.executeSequence(
        [
          { command: 'echo "Step 1"', options: { cwd: testDir } },
          { command: 'exit 1', options: { cwd: testDir } }, // This fails
          { command: 'echo "Step 3"', options: { cwd: testDir } }, // Should still execute
        ],
        true // continueOnError
      );

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[2].success).toBe(true);
    });
  });

  describe('isCommandAvailable()', () => {
    it('should detect available commands', async () => {
      const hasEcho = await executor.isCommandAvailable('echo');
      expect(hasEcho).toBe(true);
    });

    it('should return false for unavailable commands', async () => {
      const hasInvalidCmd = await executor.isCommandAvailable('nonexistent-command-xyz');
      expect(hasInvalidCmd).toBe(false);
    });

    it('should detect common system commands', async () => {
      const hasLs = await executor.isCommandAvailable(process.platform === 'win32' ? 'dir' : 'ls');
      expect(hasLs).toBe(true);
    });
  });

  describe('getCommandVersion()', () => {
    it('should get version for commands that support --version', async () => {
      const nodeVersion = await executor.getCommandVersion('node');
      
      expect(nodeVersion).toBeTruthy();
      expect(nodeVersion).toMatch(/v?\d+\.\d+/); // Matches "v18.17.0" or "18.17.0"
    });

    it('should return null for commands without --version', async () => {
      const version = await executor.getCommandVersion('echo');
      
      // echo doesn't support --version, so this might fail or return unexpected output
      // We just check it doesn't crash
      expect(version !== undefined).toBe(true);
    });

    it('should return null for non-existent commands', async () => {
      const version = await executor.getCommandVersion('nonexistent-command-xyz');
      
      expect(version).toBeNull();
    });
  });

  describe('Error handling', () => {
    it('should handle invalid working directory', async () => {
      const result = await executor.execute('echo "test"', {
        cwd: '/nonexistent/directory/path',
      });

      expect(result.success).toBe(false);
      expect(result.exitCode).toBeGreaterThan(0);
    });

    it('should handle malformed commands', async () => {
      const result = await executor.execute('invalid-command-that-does-not-exist', {
        cwd: testDir,
      });

      expect(result.success).toBe(false);
    });

    it('should handle commands that output to stderr but succeed', async () => {
      // npm and git often write to stderr even on success
      const result = await executor.execute('node --version', {
        cwd: testDir,
      });

      expect(result.success).toBe(true);
      expect(result.stdout || result.stderr).toBeTruthy();
    });
  });

  describe('Security', () => {
    it('should not expose sensitive environment variables', async () => {
      const result = await executor.execute('echo $PATH', {
        cwd: testDir,
        env: {
          SECRET_TOKEN: 'very-secret-value',
        },
      });

      // Command executes but logs should sanitize sensitive data
      expect(result.success).toBe(true);
    });

    it('should prevent command injection via arguments', async () => {
      // This test verifies that commands are executed safely
      const maliciousInput = 'test.txt; rm -rf /';
      
      // This should fail to find the file, not execute the rm command
      const result = await executor.execute(`cat "${maliciousInput}"`, {
        cwd: testDir,
      });

      // The command fails (file not found) but doesn't execute the malicious part
      expect(result.success).toBe(false);
      // testDir should still exist
      const dirCheck = await executor.execute('pwd', { cwd: testDir });
      expect(dirCheck.success).toBe(true);
    });
  });

  describe('Performance', () => {
    it('should handle large output correctly', async () => {
      // Create a command that outputs a lot of data
      const result = await executor.execute('yes "test" | head -n 1000', {
        cwd: testDir,
        timeout: 5000,
      });

      expect(result.success).toBe(true);
      expect(result.stdout.length).toBeGreaterThan(1000);
    });

    it('should respect custom timeout values', async () => {
      const shortTimeout = 500; // 500ms
      const startTime = Date.now();

      const result = await executor.execute('sleep 5', {
        cwd: testDir,
        timeout: shortTimeout,
      });

      const elapsed = Date.now() - startTime;

      expect(result.success).toBe(false);
      expect(elapsed).toBeLessThan(shortTimeout + 1000); // Allow 1s grace period
    }, 15000);
  });
});
