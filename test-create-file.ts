/**
 * Test file creation with filesystem writes
 * This simulates the createFile controller function
 */

import prisma from './backend/src/config/database';
import { promises as fs } from 'fs';
import path from 'path';

const PROJECTS_DIR = path.join(process.cwd(), 'projects');

async function testCreateFile() {
  console.log('🧪 Testing File Creation with Filesystem Write\n');

  try {
    // 1. Find an existing project
    console.log('1️⃣ Finding a project...');
    const project = await prisma.project.findFirst({
      orderBy: { createdAt: 'desc' },
    });

    if (!project) {
      console.log('❌ No projects found');
      return;
    }

    console.log(`✅ Using project: ${project.name} (${project.id})\n`);

    // 2. Create a test file in the database
    const testFilePath = '/src/test.ts';
    const testContent = `// Test file created at ${new Date().toISOString()}
export function hello() {
  console.log('Hello from test file!');
}
`;

    console.log('2️⃣ Creating file in database...');
    console.log(`   Path: ${testFilePath}`);
    console.log(`   Content: ${testContent.length} bytes\n`);

    // Check if file already exists
    const existing = await prisma.projectFile.findFirst({
      where: {
        projectId: project.id,
        path: testFilePath,
      },
    });

    let file;
    if (existing) {
      console.log('   ℹ️  File already exists, updating...');
      file = await prisma.projectFile.update({
        where: { id: existing.id },
        data: {
          content: testContent,
          updatedAt: new Date(),
        },
      });
    } else {
      file = await prisma.projectFile.create({
        data: {
          projectId: project.id,
          path: testFilePath,
          content: testContent,
          language: 'typescript',
        },
      });
    }

    console.log(`✅ File created/updated in database (ID: ${file.id})\n`);

    // 3. Write to filesystem (simulating the controller's new code)
    console.log('3️⃣ Writing to filesystem...');
    const projectDir = path.join(PROJECTS_DIR, project.id);
    const fullFilePath = path.join(projectDir, testFilePath);
    const fileDir = path.dirname(fullFilePath);

    console.log(`   Project dir: ${projectDir}`);
    console.log(`   File path: ${fullFilePath}`);
    console.log(`   File dir: ${fileDir}\n`);

    // Ensure directory exists
    await fs.mkdir(fileDir, { recursive: true });
    console.log(`✅ Created directory: ${fileDir}`);

    // Write file content
    await fs.writeFile(fullFilePath, testContent, 'utf8');
    console.log(`✅ Written file: ${fullFilePath}\n`);

    // 4. Verify the file exists and content matches
    console.log('4️⃣ Verifying filesystem write...');
    const readContent = await fs.readFile(fullFilePath, 'utf8');
    
    if (readContent === testContent) {
      console.log(`✅ File exists on filesystem`);
      console.log(`✅ Content matches database (${readContent.length} bytes)`);
      console.log(`\n🎉 SUCCESS: File was written to filesystem!\n`);
    } else {
      console.log(`❌ Content mismatch!`);
      console.log(`   Database: ${testContent.length} bytes`);
      console.log(`   Filesystem: ${readContent.length} bytes`);
    }

    // 5. Show the file structure
    console.log('5️⃣ Project file structure:');
    await listDirectory(projectDir, '');

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

async function listDirectory(dir: string, indent: string) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        console.log(`${indent}📁 ${entry.name}/`);
        await listDirectory(fullPath, indent + '  ');
      } else {
        const stats = await fs.stat(fullPath);
        console.log(`${indent}📄 ${entry.name} (${stats.size} bytes)`);
      }
    }
  } catch (error) {
    // Directory doesn't exist or is inaccessible
  }
}

// Run the test
testCreateFile().catch(console.error);
