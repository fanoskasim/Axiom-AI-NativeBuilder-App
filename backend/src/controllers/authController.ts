import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { Secret, SignOptions } from 'jsonwebtoken';
import { UserRegistrationSchema, UserLoginSchema, ErrorCode } from '@axiom/shared-layer';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import env from '../config/env';

/**
 * Authentication Controller
 */

/**
 * Register a new user
 */
export async function register(req: Request, res: Response): Promise<void> {
  // Validate request body
  const data = UserRegistrationSchema.parse(req.body);

  // Check if user already exists
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email: data.email },
        { username: data.username },
      ],
    },
  });

  if (existingUser) {
    throw new AppError(
      409,
      ErrorCode.CONFLICT,
      'User with this email or username already exists'
    );
  }

  // Hash password
  const passwordHash = await bcrypt.hash(data.password, 10);

  // Create user
  const user = await prisma.user.create({
    data: {
      email: data.email,
      username: data.username,
      passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      role: 'user',
    },
  });

  // Generate JWT token
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET as Secret,
    { expiresIn: env.JWT_EXPIRY || '7d' } as SignOptions
  );

  res.status(201).json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    },
  });
}

/**
 * Login user
 */
export async function login(req: Request, res: Response): Promise<void> {
  // Validate request body
  const data = UserLoginSchema.parse(req.body);

  // Find user
  const user = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (!user) {
    throw new AppError(
      401,
      ErrorCode.AUTHENTICATION_ERROR,
      'Invalid credentials'
    );
  }

  // Verify password
  const isValidPassword = await bcrypt.compare(data.password, user.passwordHash);

  if (!isValidPassword) {
    throw new AppError(
      401,
      ErrorCode.AUTHENTICATION_ERROR,
      'Invalid credentials'
    );
  }

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  // Generate JWT token
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET as Secret,
    { expiresIn: env.JWT_EXPIRY || '7d' } as SignOptions
  );

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    },
  });
}

/**
 * Get user profile
 */
export async function getProfile(req: Request, res: Response): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true,
      email: true,
      username: true,
      firstName: true,
      lastName: true,
      role: true,
      emailVerified: true,
      createdAt: true,
      lastLoginAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'User not found');
  }

  res.json({
    success: true,
    data: user,
  });
}

/**
 * Update user profile
 */
export async function updateProfile(req: Request, res: Response): Promise<void> {
  const { firstName, lastName } = req.body;

  const user = await prisma.user.update({
    where: { id: req.user!.userId },
    data: {
      firstName,
      lastName,
    },
    select: {
      id: true,
      email: true,
      username: true,
      firstName: true,
      lastName: true,
      role: true,
    },
  });

  res.json({
    success: true,
    data: user,
  });
}

/**
 * OAuth Google Login/Registration
 */
export async function oauthGoogle(req: Request, res: Response): Promise<void> {
  const { email, name, picture } = req.body;

  if (!email || !name) {
    throw new AppError(
      400,
      ErrorCode.VALIDATION_ERROR,
      'Email and name are required for OAuth login'
    );
  }

  // Check if user exists
  let user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    // Create new user from OAuth data
    // Generate username from email
    const username = email.split('@')[0] + '_' + Math.random().toString(36).substring(2, 7);
    
    // Split name into first and last name
    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0] || name;
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

    const userData: any = {
      email,
      username,
      firstName,
      lastName,
      passwordHash: '', // OAuth users don't have passwords
      role: 'user',
      emailVerified: true, // OAuth emails are pre-verified
    };
    
    // Add OAuth fields if schema supports them
    try {
      userData.oauthProvider = 'google';
      userData.oauthId = email;
      userData.avatarUrl = picture;
    } catch (e) {
      // OAuth fields not in schema yet
    }

    user = await prisma.user.create({ data: userData });
  } else {
    // Update last login
    const updateData: any = {
      lastLoginAt: new Date(),
    };
    
    // Add OAuth fields if schema supports them
    try {
      if (!user.oauthProvider) updateData.oauthProvider = 'google';
      if (!user.oauthId) updateData.oauthId = email;
      if (picture && !user.avatarUrl) updateData.avatarUrl = picture;
    } catch (e) {
      // OAuth fields not in schema yet
    }
    
    await prisma.user.update({
      where: { id: user.id },
      data: updateData,
    });
  }

  // Generate JWT token
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET as Secret,
    { expiresIn: env.JWT_EXPIRY || '7d' } as SignOptions
  );

  const userData: any = {
    id: user.id,
    email: user.email,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
  };
  
  // Add avatarUrl if available
  try {
    if (user.avatarUrl) userData.avatarUrl = user.avatarUrl;
  } catch (e) {
    // avatarUrl field not in schema yet
  }

  res.json({
    success: true,
    data: {
      token,
      user: userData,
    },
  });
}

/**
 * OAuth Facebook Login/Registration
 */
export async function oauthFacebook(req: Request, res: Response): Promise<void> {
  const { email, name, picture } = req.body;

  if (!email || !name) {
    throw new AppError(
      400,
      ErrorCode.VALIDATION_ERROR,
      'Email and name are required for OAuth login'
    );
  }

  // Check if user exists
  let user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    // Create new user from OAuth data
    // Generate username from email
    const username = email.split('@')[0] + '_' + Math.random().toString(36).substring(2, 7);
    
    // Split name into first and last name
    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0] || name;
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

    const userData: any = {
      email,
      username,
      firstName,
      lastName,
      passwordHash: '', // OAuth users don't have passwords
      role: 'user',
      emailVerified: true, // OAuth emails are pre-verified
    };
    
    // Add OAuth fields if schema supports them
    try {
      userData.oauthProvider = 'facebook';
      userData.oauthId = email;
      userData.avatarUrl = picture;
    } catch (e) {
      // OAuth fields not in schema yet
    }

    user = await prisma.user.create({ data: userData });
  } else {
    // Update last login
    const updateData: any = {
      lastLoginAt: new Date(),
    };
    
    // Add OAuth fields if schema supports them
    try {
      if (!user.oauthProvider) updateData.oauthProvider = 'facebook';
      if (!user.oauthId) updateData.oauthId = email;
      if (picture && !user.avatarUrl) updateData.avatarUrl = picture;
    } catch (e) {
      // OAuth fields not in schema yet
    }
    
    await prisma.user.update({
      where: { id: user.id },
      data: updateData,
    });
  }

  // Generate JWT token
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET as Secret,
    { expiresIn: env.JWT_EXPIRY || '7d' } as SignOptions
  );

  const userData: any = {
    id: user.id,
    email: user.email,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
  };
  
  // Add avatarUrl if available
  try {
    if (user.avatarUrl) userData.avatarUrl = user.avatarUrl;
  } catch (e) {
    // avatarUrl field not in schema yet
  }

  res.json({
    success: true,
    data: {
      token,
      user: userData,
    },
  });
}
