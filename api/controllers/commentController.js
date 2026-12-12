import { body } from 'express-validator';
import * as db from '../db/queries.js';
import { parseId, rejectInvalid } from '../lib/validation.js';
import { findOwnPost, findVisiblePost } from './postController.js';

const nameRule = body('name')
  .isString()
  .withMessage('Tell us your name.')
  .bail()
  .trim()
  .notEmpty()
  .withMessage('Tell us your name.')
  .bail()
  .isLength({ max: 50 })
  .withMessage('Names can be up to 50 characters.');

const bodyRule = body('body')
  .isString()
  .withMessage('Write a comment.')
  .bail()
  .trim()
  .notEmpty()
  .withMessage('Write a comment.')
  .bail()
  .isLength({ max: 1000 })
  .withMessage('Comments can be up to 1,000 characters.');

async function findComment(req, res, post) {
  const id = parseId(req.params.commentId);
  const comment = id ? await db.getComment(post.id, id) : null;
  if (!comment) res.status(404).json({ error: 'Comment not found.' });
  return comment;
}

export async function listComments(req, res) {
  const post = await findVisiblePost(req, res);
  if (!post) return;
  res.json({ comments: await db.getComments(post.id) });
}

// Anyone can comment on a published post
export const createComment = [
  nameRule,
  bodyRule,
  rejectInvalid,
  async (req, res) => {
    const post = await findVisiblePost(req, res);
    if (!post) return;
    if (!post.published) {
      res.status(403).json({ error: 'Comments open once the post is published.' });
      return;
    }
    const comment = await db.createComment(post.id, { name: req.body.name, body: req.body.body });
    res.status(201).json({ comment });
  },
];

// The post's author can edit or delete its comments
export const updateComment = [
  bodyRule,
  rejectInvalid,
  async (req, res) => {
    const post = await findOwnPost(req, res);
    if (!post) return;
    const comment = await findComment(req, res, post);
    if (!comment) return;
    res.json({ comment: await db.updateComment(comment.id, req.body.body) });
  },
];

export async function deleteComment(req, res) {
  const post = await findOwnPost(req, res);
  if (!post) return;
  const comment = await findComment(req, res, post);
  if (!comment) return;
  await db.deleteComment(comment.id);
  res.status(204).end();
}
