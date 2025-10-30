/**
 * Check all projects and their files
 */

import prisma from './backend/src/config/database';

async function checkAllProjects() {
  console.log('🔍 Checking all projects and files\n');

  try {
    // Get all projects
    const projects = await prisma.project.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    console.log(`Found ${projects.length} projects\n`);

    for (const project of projects) {
      console.log(`📁 Project: ${project.name}`);
      console.log(`   ID: ${project.id}`);
      console.log(`   Status: ${project.status}`);

      // Get files for this project
      const files = await prisma.projectFile.findMany({
        where: { projectId: project.id },
      });

      console.log(`   Files: ${files.length}`);
      
      if (files.length > 0) {
        files.slice(0, 3).forEach(file => {
          console.log(`     - ${file.path} (${file.content.length} bytes)`);
        });
        if (files.length > 3) {
          console.log(`     ... and ${files.length - 3} more`);
        }
      }
      console.log('');
    }

    // Get total file count
    const totalFiles = await prisma.projectFile.count();
    console.log(`\n📊 Total files across all projects: ${totalFiles}`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAllProjects().catch(console.error);
