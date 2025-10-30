import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { ProjectService } from '../services/projectService';
import { 
  logger, 
  ProjectStatus,
  ProjectCreateRequestSchema,
  ProjectUpdateRequestSchema 
} from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

describe('Project Service Integration Tests', () => {
  let projectService: ProjectService;
  let testUserId: string;
  let testProjectId: string;

  beforeAll(async () => {
    projectService = new ProjectService();
    
    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'project-test@example.com',
        name: 'Project Test User',
        role: 'USER',
        createdAt: new Date(),
      },
    });
    testUserId = user.id;
  });

  afterAll(async () => {
    // Cleanup test data
    await prisma.project.deleteMany({
      where: { userId: testUserId },
    });
    
    await prisma.user.delete({
      where: { id: testUserId },
    }).catch(() => {});
    
    await prisma.$disconnect();
  });

  describe('Project Creation', () => {
    it('should create new project with shared-layer validation', async () => {
      const projectData = {
        name: 'Test Project',
        description: 'A test project for integration testing',
        userId: testUserId,
      };
      
      // Validate with shared-layer schema
      const validated = ProjectCreateRequestSchema.parse(projectData);
      
      const project = await projectService.create(validated);
      
      expect(project).toBeDefined();
      expect(project.id).toBeTruthy();
      expect(project.name).toBe('Test Project');
      expect(project.description).toBe('A test project for integration testing');
      expect(project.userId).toBe(testUserId);
      expect(project.status).toBe(ProjectStatus.ACTIVE);
      expect(project.createdAt).toBeInstanceOf(Date);
      
      testProjectId = project.id;
      
      logger.info('Project created', { projectId: project.id });
    });

    it('should create project with minimal required fields', async () => {
      const minimalData = {
        name: 'Minimal Project',
        userId: testUserId,
      };
      
      const project = await projectService.create(minimalData);
      
      expect(project).toBeDefined();
      expect(project.name).toBe('Minimal Project');
      expect(project.description).toBeNull();
      
      logger.info('Minimal project created', { projectId: project.id });
    });

    it('should reject invalid project data', async () => {
      const invalidData = {
        name: '', // Empty name should fail validation
        userId: testUserId,
      };
      
      await expect(projectService.create(invalidData)).rejects.toThrow();
    });

    it('should set default status to ACTIVE', async () => {
      const projectData = {
        name: 'Status Test Project',
        userId: testUserId,
      };
      
      const project = await projectService.create(projectData);
      
      expect(project.status).toBe(ProjectStatus.ACTIVE);
      
      logger.info('Default status verified', { status: project.status });
    });
  });

  describe('Project Retrieval', () => {
    it('should retrieve project by ID', async () => {
      const project = await projectService.getById(testProjectId);
      
      expect(project).toBeDefined();
      expect(project.id).toBe(testProjectId);
      expect(project.name).toBe('Test Project');
      
      logger.info('Project retrieved', { projectId: project.id });
    });

    it('should retrieve all projects for user', async () => {
      // Create additional projects
      await projectService.create({
        name: 'Project 2',
        userId: testUserId,
      });
      
      await projectService.create({
        name: 'Project 3',
        userId: testUserId,
      });
      
      const projects = await projectService.getByUserId(testUserId);
      
      expect(projects).toBeInstanceOf(Array);
      expect(projects.length).toBeGreaterThanOrEqual(3);
      
      projects.forEach(project => {
        expect(project.userId).toBe(testUserId);
      });
      
      logger.info('User projects retrieved', { count: projects.length });
    });

    it('should return null for non-existent project', async () => {
      const fakeId = crypto.randomUUID();
      
      const project = await projectService.getById(fakeId);
      
      expect(project).toBeNull();
    });

    it('should retrieve projects with pagination', async () => {
      const page = 1;
      const pageSize = 2;
      
      const result = await projectService.list(testUserId, { page, pageSize });
      
      expect(result).toHaveProperty('projects');
      expect(result).toHaveProperty('totalCount');
      expect(result).toHaveProperty('page');
      expect(result).toHaveProperty('pageSize');
      expect(result.projects.length).toBeLessThanOrEqual(pageSize);
      
      logger.info('Paginated projects retrieved', { 
        page: result.page,
        count: result.projects.length 
      });
    });

    it('should filter projects by status', async () => {
      const activeProjects = await projectService.getByStatus(testUserId, ProjectStatus.ACTIVE);
      
      expect(activeProjects).toBeInstanceOf(Array);
      activeProjects.forEach(project => {
        expect(project.status).toBe(ProjectStatus.ACTIVE);
      });
      
      logger.info('Filtered projects by status', { 
        status: ProjectStatus.ACTIVE,
        count: activeProjects.length 
      });
    });
  });

  describe('Project Update', () => {
    it('should update project details', async () => {
      const updateData = {
        name: 'Updated Test Project',
        description: 'Updated description',
      };
      
      // Validate with shared-layer schema
      const validated = ProjectUpdateRequestSchema.parse(updateData);
      
      const updated = await projectService.update(testProjectId, validated);
      
      expect(updated.name).toBe('Updated Test Project');
      expect(updated.description).toBe('Updated description');
      expect(updated.id).toBe(testProjectId);
      
      logger.info('Project updated', { projectId: updated.id });
    });

    it('should update project status', async () => {
      const updated = await projectService.updateStatus(testProjectId, ProjectStatus.ARCHIVED);
      
      expect(updated.status).toBe(ProjectStatus.ARCHIVED);
      
      // Revert status for other tests
      await projectService.updateStatus(testProjectId, ProjectStatus.ACTIVE);
      
      logger.info('Project status updated', { status: updated.status });
    });

    it('should update only specified fields', async () => {
      const originalProject = await projectService.getById(testProjectId);
      
      const updateData = {
        description: 'Only description updated',
      };
      
      const updated = await projectService.update(testProjectId, updateData);
      
      expect(updated.name).toBe(originalProject.name); // Name unchanged
      expect(updated.description).toBe('Only description updated');
      
      logger.info('Partial update completed', { projectId: updated.id });
    });

    it('should track update timestamp', async () => {
      const beforeUpdate = new Date();
      
      await projectService.update(testProjectId, {
        description: 'Timestamp test',
      });
      
      const updated = await projectService.getById(testProjectId);
      
      expect(updated.updatedAt).toBeDefined();
      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
      
      logger.info('Update timestamp tracked', { updatedAt: updated.updatedAt });
    });
  });

  describe('Project Deletion', () => {
    it('should soft delete project (set status to DELETED)', async () => {
      const projectToDelete = await projectService.create({
        name: 'Project to Delete',
        userId: testUserId,
      });
      
      await projectService.softDelete(projectToDelete.id);
      
      const deleted = await projectService.getById(projectToDelete.id);
      
      expect(deleted.status).toBe(ProjectStatus.DELETED);
      
      logger.info('Project soft deleted', { projectId: projectToDelete.id });
    });

    it('should hard delete project permanently', async () => {
      const projectToDelete = await projectService.create({
        name: 'Project to Hard Delete',
        userId: testUserId,
      });
      
      await projectService.hardDelete(projectToDelete.id);
      
      const deleted = await projectService.getById(projectToDelete.id);
      
      expect(deleted).toBeNull();
      
      logger.info('Project hard deleted', { projectId: projectToDelete.id });
    });

    it('should cascade delete related data', async () => {
      const projectWithData = await projectService.create({
        name: 'Project with Related Data',
        userId: testUserId,
      });
      
      // Add related data (memories, agent executions, etc.)
      await prisma.projectMemory.create({
        data: {
          projectId: projectWithData.id,
          type: 'CONTEXT',
          content: 'Test memory',
          embedding: JSON.stringify(new Array(768).fill(0)),
          createdAt: new Date(),
        },
      });
      
      await projectService.hardDelete(projectWithData.id);
      
      // Verify related data is also deleted
      const memories = await prisma.projectMemory.findMany({
        where: { projectId: projectWithData.id },
      });
      
      expect(memories.length).toBe(0);
      
      logger.info('Cascade delete completed', { projectId: projectWithData.id });
    });
  });

  describe('Project Search and Filtering', () => {
    it('should search projects by name', async () => {
      await projectService.create({
        name: 'React Dashboard Application',
        userId: testUserId,
      });
      
      await projectService.create({
        name: 'Node.js Backend API',
        userId: testUserId,
      });
      
      const results = await projectService.search(testUserId, 'React');
      
      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toContain('React');
      
      logger.info('Projects searched', { query: 'React', count: results.length });
    });

    it('should filter projects by date range', async () => {
      const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
      const endDate = new Date();
      
      const results = await projectService.getByDateRange(testUserId, startDate, endDate);
      
      expect(results).toBeInstanceOf(Array);
      results.forEach(project => {
        expect(new Date(project.createdAt).getTime()).toBeGreaterThanOrEqual(startDate.getTime());
        expect(new Date(project.createdAt).getTime()).toBeLessThanOrEqual(endDate.getTime());
      });
      
      logger.info('Projects filtered by date', { count: results.length });
    });

    it('should sort projects by creation date', async () => {
      const projects = await projectService.getByUserId(testUserId, { 
        sortBy: 'createdAt',
        sortOrder: 'desc' 
      });
      
      for (let i = 0; i < projects.length - 1; i++) {
        const currentDate = new Date(projects[i].createdAt).getTime();
        const nextDate = new Date(projects[i + 1].createdAt).getTime();
        expect(currentDate).toBeGreaterThanOrEqual(nextDate);
      }
      
      logger.info('Projects sorted by date', { count: projects.length });
    });
  });

  describe('Project Statistics', () => {
    it('should retrieve project statistics', async () => {
      const stats = await projectService.getStats(testProjectId);
      
      expect(stats).toBeDefined();
      expect(stats).toHaveProperty('totalMemories');
      expect(stats).toHaveProperty('totalAgentExecutions');
      expect(stats).toHaveProperty('lastActivity');
      expect(typeof stats.totalMemories).toBe('number');
      
      logger.info('Project statistics retrieved', { stats });
    });

    it('should count projects by status', async () => {
      const counts = await projectService.countByStatus(testUserId);
      
      expect(counts).toBeDefined();
      expect(counts).toHaveProperty(ProjectStatus.ACTIVE);
      expect(counts).toHaveProperty(ProjectStatus.ARCHIVED);
      expect(counts).toHaveProperty(ProjectStatus.DELETED);
      
      logger.info('Project counts by status', { counts });
    });

    it('should calculate total storage used', async () => {
      const storage = await projectService.getTotalStorage(testProjectId);
      
      expect(typeof storage).toBe('number');
      expect(storage).toBeGreaterThanOrEqual(0);
      
      logger.info('Project storage calculated', { storage });
    });
  });

  describe('Project Collaboration', () => {
    it('should add collaborator to project', async () => {
      const collaborator = await prisma.user.create({
        data: {
          email: 'collaborator@example.com',
          name: 'Collaborator User',
          role: 'USER',
          createdAt: new Date(),
        },
      });
      
      await projectService.addCollaborator(testProjectId, collaborator.id, 'EDITOR');
      
      const project = await projectService.getById(testProjectId);
      const collaborators = await projectService.getCollaborators(testProjectId);
      
      expect(collaborators).toBeInstanceOf(Array);
      expect(collaborators.some(c => c.userId === collaborator.id)).toBe(true);
      
      // Cleanup
      await projectService.removeCollaborator(testProjectId, collaborator.id);
      await prisma.user.delete({ where: { id: collaborator.id } });
      
      logger.info('Collaborator added', { collaboratorId: collaborator.id });
    });

    it('should list all collaborators with roles', async () => {
      const collaborators = await projectService.getCollaborators(testProjectId);
      
      expect(collaborators).toBeInstanceOf(Array);
      collaborators.forEach(collaborator => {
        expect(collaborator).toHaveProperty('userId');
        expect(collaborator).toHaveProperty('role');
        expect(['OWNER', 'EDITOR', 'VIEWER']).toContain(collaborator.role);
      });
      
      logger.info('Collaborators listed', { count: collaborators.length });
    });
  });

  describe('Project Validation', () => {
    it('should validate project name length', async () => {
      const longName = 'A'.repeat(300); // Very long name
      
      await expect(
        projectService.create({
          name: longName,
          userId: testUserId,
        })
      ).rejects.toThrow();
    });

    it('should validate user ownership', async () => {
      const fakeUserId = crypto.randomUUID();
      
      await expect(
        projectService.update(testProjectId, { name: 'Unauthorized Update' }, fakeUserId)
      ).rejects.toThrow();
    });

    it('should prevent duplicate project names for same user', async () => {
      const projectName = 'Unique Project Name';
      
      await projectService.create({
        name: projectName,
        userId: testUserId,
      });
      
      // Attempting to create another project with same name should fail
      await expect(
        projectService.create({
          name: projectName,
          userId: testUserId,
        })
      ).rejects.toThrow();
    });
  });

  describe('Integration with Memory Service', () => {
    it('should retrieve project with associated memories', async () => {
      const projectWithMemories = await projectService.getWithMemories(testProjectId);
      
      expect(projectWithMemories).toBeDefined();
      expect(projectWithMemories).toHaveProperty('memories');
      expect(projectWithMemories.memories).toBeInstanceOf(Array);
      
      logger.info('Project with memories retrieved', { 
        projectId: testProjectId,
        memoryCount: projectWithMemories.memories.length 
      });
    });

    it('should retrieve project with agent execution history', async () => {
      const projectWithHistory = await projectService.getWithAgentHistory(testProjectId);
      
      expect(projectWithHistory).toBeDefined();
      expect(projectWithHistory).toHaveProperty('agentExecutions');
      expect(projectWithHistory.agentExecutions).toBeInstanceOf(Array);
      
      logger.info('Project with agent history retrieved', { 
        projectId: testProjectId,
        executionCount: projectWithHistory.agentExecutions.length 
      });
    });
  });
});
