import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../lib/auth.js';

const authRouter = Router();

authRouter.post('/login', authController.logIn);
authRouter.get('/me', requireAuth, authController.showCurrentUser);

export default authRouter;
