import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import * as authController from '../controllers/authController';
import { authenticate } from '../middleware/authMiddleware';

/**
 * Authentication Routes
 * Handles user registration, login, and profile management
 */

const router = Router();

// Public routes
router.post('/register', asyncHandler(authController.register));
router.post('/login', asyncHandler(authController.login));

// OAuth routes
router.post('/oauth/google', asyncHandler(authController.oauthGoogle));
router.post('/oauth/facebook', asyncHandler(authController.oauthFacebook));

// Protected routes
router.get('/me', authenticate, asyncHandler(authController.getProfile));
router.put('/me', authenticate, asyncHandler(authController.updateProfile));

export default router;
