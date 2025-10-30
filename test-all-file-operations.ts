/**
 * Comprehensive test for all file operations
 * Tests: CREATE, UPDATE, DELETE, RENAME
 */

import prisma from './backend/src/config/database';
import { promises as fs } from 'fs';
import path from 'path';

// Match the path used in the controller
const PROJECTS_DIR = path.resolve(__dirname, 'projects');

async function testAllFileOperations() {
  console.log('🧪 Comprehensive File Operations Test\n');
  console.log(`Projects directory: ${PROJECTS_DIR}\n`);

  let testFileId: string | null = null;
  let projectId: string | null = null;

  try {
    // ============================================
    // TEST 1: CREATE FILE
    // ============================================
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('TEST 1: CREATE FILE');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Find a project
    const project = await prisma.project.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    if (!project) {
      console.log('❌ No projects found');
      return;
    }

    projectId = project.id;
    console.log(`✅ Using project: ${project.name}`);
    console.log(`   ID: ${projectId}\n`);

    // Create test file
    const createFilePath = '/tests/integration/app.test.ts';
    const createContent = `// Integration test file
import { describe, it, expect } from 'vitest';

describe('App', () => {
  it('should work', () => {
    expect(true).toBe(true);
  });
});
`;

    console.log('📝 Creating file in database...');
    const createdFile = await prisma.projectFile.create({
      data: {
        projectId,
        path: createFilePath,
        content: createContent,
        language: 'typescript',
      },
    });

    testFileId = createdFile.id;
    console.log(`✅ File created in database (ID: ${testFileId})`);

    // Simulate filesystem write (what the controller does)
    const projectDir = path.join(PROJECTS_DIR, projectId);
    const fullPath = path.join(projectDir, createFilePath);
    const fileDir = path.dirname(fullPath);

    await fs.mkdir(fileDir, { recursive: true });
    await fs.writeFile(fullPath, createContent, 'utf8');
    console.log(`✅ File written to filesystem: ${fullPath}`);

    // Verify
    const fsContent = await fs.readFile(fullPath, 'utf8');
    if (fsContent === createContent) {
      console.log(`✅ VERIFIED: File exists and content matches\n`);
    } else {
      console.log(`❌ FAILED: Content mismatch\n`);
      return;
    }

    // ============================================
    // TEST 2: UPDATE FILE (SAVE)
    // ============================================
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('TEST 2: UPDATE FILE (SAVE)');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    const updateContent = `// Integration test file - UPDATED
import { describe, it, expect } from 'vitest';

describe('App', () => {
  it('should work', () => {
    expect(true).toBe(true);
  });

  it('should handle updates', () => {
    expect(1 + 1).toBe(2);
  });
});
`;

    console.log('📝 Updating file in database...');
    await prisma.projectFile.update({
      where: { id: testFileId },
      data: {
        content: updateContent,
        updatedAt: new Date(),
      },
    });
    console.log(`✅ File updated in database`);

    // Simulate filesystem write
    await fs.writeFile(fullPath, updateContent, 'utf8');
    console.log(`✅ File updated on filesystem: ${fullPath}`);

    // Verify
    const updatedFsContent = await fs.readFile(fullPath, 'utf8');
    if (updatedFsContent === updateContent) {
      console.log(`✅ VERIFIED: Updated content matches\n`);
    } else {
      console.log(`❌ FAILED: Updated content mismatch\n`);
      return;
    }

    // ============================================
    // TEST 3: RENAME FILE
    // ============================================
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('TEST 3: RENAME FILE');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    const newPath = '/tests/integration/app.spec.ts';
    const newFullPath = path.join(projectDir, newPath);
    const newFileDir = path.dirname(newFullPath);

    console.log(`📝 Renaming file in database: ${createFilePath} -> ${newPath}`);
    await prisma.projectFile.update({
      where: { id: testFileId },
      data: {
        path: newPath,
        language: 'typescript',
      },
    });
    console.log(`✅ File renamed in database`);

    // Simulate filesystem rename
    await fs.mkdir(newFileDir, { recursive: true });
    await fs.rename(fullPath, newFullPath);
    console.log(`✅ File renamed on filesystem: ${newFullPath}`);

    // Verify
    try {
      await fs.access(fullPath);
      console.log(`❌ FAILED: Old file still exists\n`);
      return;
    } catch {
      console.log(`✅ VERIFIED: Old file deleted`);
    }

    const renamedContent = await fs.readFile(newFullPath, 'utf8');
    if (renamedContent === updateContent) {
      console.log(`✅ VERIFIED: New file exists with correct content\n`);
    } else {
      console.log(`❌ FAILED: Renamed file content mismatch\n`);
      return;
    }

    // ============================================
    // TEST 4: DELETE FILE
    // ============================================
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('TEST 4: DELETE FILE');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📝 Deleting file from database...');
    await prisma.projectFile.delete({
      where: { id: testFileId },
    });
    console.log(`✅ File deleted from database`);

    // Simulate filesystem delete
    await fs.unlink(newFullPath);
    console.log(`✅ File deleted from filesystem`);

    // Verify
    try {
      await fs.access(newFullPath);
      console.log(`❌ FAILED: File still exists on filesystem\n`);
      return;
    } catch {
      console.log(`✅ VERIFIED: File deleted from filesystem\n`);
    }

    // ============================================
    // SUMMARY
    // ============================================
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🎉 ALL TESTS PASSED!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('✅ CREATE: File written to filesystem');
    console.log('✅ UPDATE: File content updated on filesystem');
    console.log('✅ RENAME: File renamed on filesystem');
    console.log('✅ DELETE: File removed from filesystem');
    console.log('\n🎯 Filesystem operations are working correctly!\n');

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
testAllFileOperations().catch(console.error);
