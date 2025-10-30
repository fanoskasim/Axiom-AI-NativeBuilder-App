/**
 * Test script for filesystem fix
 * This directly tests if files are being written to the filesystem
 */

import prisma from './backend/src/config/database';
import { promises as fs } from 'fs';
import path from 'path';

const PROJECTS_DIR = path.join(process.cwd(), 'projects');

async function testFilesystemFix() {
  console.log('🧪 Testing Filesystem Fix\n');
  console.log(`Projects directory: ${PROJECTS_DIR}\n`);

  try {
    // 1. Find any existing project
    console.log('1️⃣ Finding existing projects...');
    const projects = await prisma.project.findMany({
      take: 1,
      orderBy: { createdAt: 'desc' },
    });

    if (projects.length === 0) {
      console.log('❌ No projects found in database');
      console.log('💡 Create a project in the UI first, then run this test again');
      return;
    }

    const project = projects[0];
    console.log(`✅ Found project: ${project.name} (${project.id})\n`);

    // 2. Find files for this project
    console.log('2️⃣ Finding files for this project...');
    const files = await prisma.projectFile.findMany({
      where: { projectId: project.id },
      take: 5,
    });

    console.log(`Found ${files.length} files in database\n`);

    if (files.length === 0) {
      console.log('❌ No files found for this project');
      console.log('💡 Create a file in the UI first, then run this test again');
      return;
    }

    // 3. Check if files exist on filesystem
    console.log('3️⃣ Checking if files exist on filesystem...');
    const projectDir = path.join(PROJECTS_DIR, project.id);

    for (const file of files) {
      const filePath = path.join(projectDir, file.path);
      console.log(`\nChecking: ${file.path}`);
      console.log(`  Full path: ${filePath}`);

      try {
        await fs.access(filePath);
        const content = await fs.readFile(filePath, 'utf8');
        console.log(`  ✅ EXISTS on filesystem`);
        console.log(`  Content length: ${content.length} bytes`);
        console.log(`  Matches DB: ${content === file.content ? '✅ YES' : '❌ NO'}`);
      } catch (error) {
        console.log(`  ❌ DOES NOT EXIST on filesystem`);
        console.log(`  Expected at: ${filePath}`);
      }
    }

    console.log('\n4️⃣ Summary:');
    console.log(`Database files: ${files.length}`);
    console.log(`Project directory: ${projectDir}`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
testFilesystemFix().catch(console.error);
