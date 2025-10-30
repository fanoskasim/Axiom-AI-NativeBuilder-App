import { z } from 'zod';

/**
 * Common Validation Schemas
 */

// UUID validation
export const UUIDSchema = z.string().uuid();

// Email validation
export const EmailSchema = z.string().email().toLowerCase();

// Password validation (min 8 chars, at least one uppercase, one lowercase, one number)
export const PasswordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// Username validation
export const UsernameSchema = z.string()
  .min(3, 'Username must be at least 3 characters')
  .max(30, 'Username must be at most 30 characters')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens');

// URL validation
export const URLSchema = z.string().url();

// ISO Date validation
export const ISODateSchema = z.string().datetime();

// Positive Integer validation
export const PositiveIntSchema = z.number().int().positive();

// Non-negative Integer validation
export const NonNegativeIntSchema = z.number().int().nonnegative();

/**
 * User Registration Schema
 */
export const UserRegistrationSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  username: UsernameSchema,
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
});

export type UserRegistration = z.infer<typeof UserRegistrationSchema>;

/**
 * User Login Schema
 */
export const UserLoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1),
});

export type UserLogin = z.infer<typeof UserLoginSchema>;

/**
 * JWT Payload Schema
 */
export const JWTPayloadSchema = z.object({
  userId: UUIDSchema,
  email: EmailSchema,
  role: z.enum(['user', 'admin', 'system']),
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
});

export type JWTPayload = z.infer<typeof JWTPayloadSchema>;
