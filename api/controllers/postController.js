import { body } from 'express-validator';
import * as db from '../db/queries.js';
import { postDetails, postSummary } from '../lib/serialize.js';
import { parseId, rejectInvalid } from '../lib/validation.js';

const MAX_TITLE = 150;
const MAX_BODY = 20000;

// Validation for a post. For updates every field is optional.
function postRules({ partial }) {
  const field = (name) => (partial ? body(name).optional() : body(name));
  return [
    field('title')
      .isString()
      .withMessage('Give the post a title.')
      .bail()
      .trim()
      .notEmpty()
      .withMessage('Give the post a title.')
      .bail()
      .isLength({ max: MAX_TITLE })
      .withMessage(`Titles can be up to ${MAX_TITLE} characters.`),
    field('body')
      .isString()
      .withMessage('Write something in the post.')
      .bail()
      .trim()
      .notEmpty()
      .withMessage('Write something in the post.')
      .bail()
      .isLength({ max: MAX_BODY })
      .withMessage('Posts can be up to 20,000 characters.'),
    body('published')
      .optional()
      .custom((value) => typeof value === 'boolean')
      .withMessage('"published" must be true or false.'),
  ];
}

// Finds a post the visitor may see. Drafts are only visible to their author.
export async function findVisiblePost(req, res) {
  const id = parseId(req.params.postId);
  const post = id ? await db.getPost(id) : null;
  if (!post || (!post.published && post.authorId !== req.user?.id)) {
    res.status(404).json({ error: 'Post not found.' });
    return null;
  }
  return post;
}

// Finds a post that the logged-in author may change
export async function findOwnPost(req, res) {
  const post = await findVisiblePost(req, res);
  if (!post) return null;
  if (post.authorId !== req.user.id) {
    res.status(403).json({ error: 'You can only change your own posts.' });
    return null;
  }
  return post;
}

export async function listPublishedPosts(req, res) {
  const posts = await db.getPublishedPosts();
  res.json({ posts: posts.map(postSummary) });
}

export async function listMyPosts(req, res) {
  const posts = await db.getPostsByAuthor(req.user.id);
  res.json({ posts: posts.map(postSummary) });
}

export async function showPost(req, res) {
  const post = await findVisiblePost(req, res);
  if (!post) return;
  res.json({ post: postDetails(post) });
}

export const createPost = [
  ...postRules({ partial: false }),
  rejectInvalid,
  async (req, res) => {
    const { title, body: text, published = false } = req.body;
    const post = await db.createPost(req.user.id, { title, body: text, published });
    res.status(201).location(`/api/posts/${post.id}`).json({ post: postDetails(post) });
  },
];

export const updatePost = [
  ...postRules({ partial: true }),
  rejectInvalid,
  async (req, res) => {
    const post = await findOwnPost(req, res);
    if (!post) return;

    const changes = {};
    for (const field of ['title', 'body', 'published']) {
      if (req.body?.[field] !== undefined) changes[field] = req.body[field];
    }
    if (Object.keys(changes).length === 0) {
      res.status(400).json({ errors: [{ field: null, message: 'Send a title, body or published value to change.' }] });
      return;
    }

    const updated = await db.updatePost(post, changes);
    res.json({ post: postDetails(updated) });
  },
];

export async function deletePost(req, res) {
  const post = await findOwnPost(req, res);
  if (!post) return;
  await db.deletePost(post.id);
  res.status(204).end();
}
