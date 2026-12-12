import { Router } from 'express';
import * as postController from '../controllers/postController.js';
import { requireAuth } from '../lib/auth.js';

// Routes for the logged-in author
const meRouter = Router();

meRouter.use(requireAuth);
meRouter.get('/posts', postController.listMyPosts);

export default meRouter;
