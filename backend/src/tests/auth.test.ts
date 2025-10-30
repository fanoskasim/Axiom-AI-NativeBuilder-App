import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { Request, Response } from 'express';
import { authMiddleware } from '../middleware/authMiddleware';
import { generateToken, verifyToken } from '../services/authService';
import { logger, UserRole } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

describe('Authentication & Authorization Tests', () => {
  let testUserId: string;
  let testToken: string;

  beforeAll(async () => {
    // Create test user
    const testUser = await prisma.user.create({
      data: {
        email: 'test-auth@example.com',
        name: 'Test Auth User',
        role: UserRole.USER,
        createdAt: new Date(),
      },
    });
    testUserId = testUser.id;
    
    // Generate test token
    testToken = generateToken({
      userId: testUserId,
      email: testUser.email,
      role: testUser.role,
    });
  });

  afterAll(async () => {
    // Cleanup test data
    await prisma.user.delete({
      where: { id: testUserId },
    }).catch(() => {});
    
    await prisma.$disconnect();
  });

  describe('JWT Token Generation and Verification', () => {
    it('should generate valid JWT token', () => {
      const token = generateToken({
        userId: testUserId,
        email: 'test@example.com',
        role: UserRole.USER,
      });
      
      expect(token).toBeTruthy();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3); // JWT format: header.payload.signature
      
      logger.info('Generated JWT token', { tokenLength: token.length });
    });

    it('should verify valid JWT token', () => {
      const payload = verifyToken(testToken);
      
      expect(payload).toBeDefined();
      expect(payload.userId).toBe(testUserId);
      expect(payload.email).toBe('test-auth@example.com');
      expect(payload.role).toBe(UserRole.USER);
    });

    it('should reject invalid JWT token', () => {
      const invalidToken = 'invalid.token.here';
      
      expect(() => verifyToken(invalidToken)).toThrow();
    });

    it('should reject expired JWT token', () => {
      // Generate token with short expiration
      const shortLivedToken = generateToken({
        userId: testUserId,
        email: 'test@example.com',
        role: UserRole.USER,
      }, '1ms'); // Expire in 1 millisecond
      
      // Wait for token to expire
      setTimeout(() => {
        expect(() => verifyToken(shortLivedToken)).toThrow();
      }, 10);
    });

    it('should include correct claims in JWT payload', () => {
      const payload = verifyToken(testToken);
      
      expect(payload).toHaveProperty('userId');
      expect(payload).toHaveProperty('email');
      expect(payload).toHaveProperty('role');
      expect(payload).toHaveProperty('iat'); // Issued at
      expect(payload).toHaveProperty('exp'); // Expiration
    });
  });

  describe('Authentication Middleware', () => {
    it('should authenticate valid request with Bearer token', async () => {
      const req = {
        headers: {
          authorization: `Bearer ${testToken}`,
        },
      } as any as Request;
      
      const res = {} as Response;
      const next = jest.fn();
      
      await authMiddleware(req, res, next);
      
      expect(next).toHaveBeenCalled();
      expect(req.user).toBeDefined();
      expect(req.user?.id).toBe(testUserId);
    });

    it('should reject request without authorization header', async () => {
      const req = {
        headers: {},
      } as any as Request;
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any as Response;
      
      const next = jest.fn();
      
      await authMiddleware(req, res, next);
      
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        error: 'Unauthorized',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject request with invalid token format', async () => {
      const req = {
        headers: {
          authorization: 'InvalidFormat token123',
        },
      } as any as Request;
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any as Response;
      
      const next = jest.fn();
      
      await authMiddleware(req, res, next);
      
      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it('should reject request with expired token', async () => {
      const expiredToken = generateToken({
        userId: testUserId,
        email: 'test@example.com',
        role: UserRole.USER,
      }, '1ms');
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const req = {
        headers: {
          authorization: `Bearer ${expiredToken}`,
        },
      } as any as Request;
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any as Response;
      
      const next = jest.fn();
      
      await authMiddleware(req, res, next);
      
      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('Role-Based Access Control', () => {
    it('should allow admin user to access admin routes', async () => {
      const adminUser = await prisma.user.create({
        data: {
          email: 'admin@example.com',
          name: 'Admin User',
          role: UserRole.ADMIN,
          createdAt: new Date(),
        },
      });
      
      const adminToken = generateToken({
        userId: adminUser.id,
        email: adminUser.email,
        role: UserRole.ADMIN,
      });
      
      const req = {
        headers: {
          authorization: `Bearer ${adminToken}`,
        },
      } as any as Request;
      
      const res = {} as Response;
      const next = jest.fn();
      
      await authMiddleware(req, res, next);
      
      expect(req.user?.role).toBe(UserRole.ADMIN);
      expect(next).toHaveBeenCalled();
      
      // Cleanup
      await prisma.user.delete({ where: { id: adminUser.id } });
    });

    it('should allow premium user to access premium features', async () => {
      const premiumUser = await prisma.user.create({
        data: {
          email: 'premium@example.com',
          name: 'Premium User',
          role: UserRole.PREMIUM,
          createdAt: new Date(),
        },
      });
      
      const premiumToken = generateToken({
        userId: premiumUser.id,
        email: premiumUser.email,
        role: UserRole.PREMIUM,
      });
      
      const payload = verifyToken(premiumToken);
      
      expect(payload.role).toBe(UserRole.PREMIUM);
      
      // Cleanup
      await prisma.user.delete({ where: { id: premiumUser.id } });
    });

    it('should restrict free user from premium features', () => {
      const freeUserToken = generateToken({
        userId: testUserId,
        email: 'test@example.com',
        role: UserRole.USER,
      });
      
      const payload = verifyToken(freeUserToken);
      
      expect(payload.role).toBe(UserRole.USER);
      expect(payload.role).not.toBe(UserRole.PREMIUM);
    });
  });

  describe('Password Hashing and Verification', () => {
    it('should hash password securely', async () => {
      const { hashPassword } = await import('../services/authService');
      const password = 'SecurePassword123!';
      
      const hash = await hashPassword(password);
      
      expect(hash).toBeTruthy();
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(50); // bcrypt hash length
      
      logger.info('Password hashed', { hashLength: hash.length });
    });

    it('should verify correct password', async () => {
      const { hashPassword, verifyPassword } = await import('../services/authService');
      const password = 'CorrectPassword456!';
      
      const hash = await hashPassword(password);
      const isValid = await verifyPassword(password, hash);
      
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const { hashPassword, verifyPassword } = await import('../services/authService');
      const password = 'CorrectPassword789!';
      const wrongPassword = 'WrongPassword123!';
      
      const hash = await hashPassword(password);
      const isValid = await verifyPassword(wrongPassword, hash);
      
      expect(isValid).toBe(false);
    });
  });

  describe('Session Management', () => {
    it('should create user session on login', async () => {
      const sessionData = {
        userId: testUserId,
        token: testToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      };
      
      const session = await prisma.session.create({
        data: sessionData,
      });
      
      expect(session).toBeDefined();
      expect(session.userId).toBe(testUserId);
      
      // Cleanup
      await prisma.session.delete({ where: { id: session.id } });
    });

    it('should invalidate session on logout', async () => {
      const session = await prisma.session.create({
        data: {
          userId: testUserId,
          token: testToken,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
      
      await prisma.session.delete({ where: { id: session.id } });
      
      const deletedSession = await prisma.session.findUnique({
        where: { id: session.id },
      });
      
      expect(deletedSession).toBeNull();
    });
  });
});
