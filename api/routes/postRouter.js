import { Router } from 'express';
import * as postController from '../controllers/postController.js';
import * as commentController from '../controllers/commentController.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';

const postRouter = Router();

postRouter.get('/', postController.listPublishedPosts);
postRouter.post('/', requireAuth, postController.createPost);
postRouter.get('/:postId', optionalAuth, postController.showPost);
postRouter.patch('/:postId', requireAuth, postController.updatePost);
postRouter.delete('/:postId', requireAuth, postController.deletePost);

postRouter.get('/:postId/comments', optionalAuth, commentController.listComments);
postRouter.post('/:postId/comments', commentController.createComment);
postRouter.patch('/:postId/comments/:commentId', requireAuth, commentController.updateComment);
postRouter.delete('/:postId/comments/:commentId', requireAuth, commentController.deleteComment);

export default postRouter;
