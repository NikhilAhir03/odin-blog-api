import { prisma } from '../lib/prisma.js';

const MAX_ID = 2147483647;
export const isValidId = (id) => Number.isInteger(id) && id > 0 && id <= MAX_ID;

const userFields = { id: true, username: true, displayName: true };
const authorFields = { select: { id: true, displayName: true } };
const postFields = {
  id: true,
  title: true,
  body: true,
  published: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  authorId: true,
  author: authorFields,
  _count: { select: { comments: true } },
};
const commentFields = {
  id: true,
  postId: true,
  name: true,
  body: true,
  createdAt: true,
  updatedAt: true,
};

/* ===== Users ===== */

export function getUserById(id) {
  if (!isValidId(id)) return null;
  return prisma.user.findUnique({ where: { id }, select: userFields });
}

// Usernames are matched without caring about capital letters
export function getUserByUsername(username) {
  return prisma.user.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
    select: { ...userFields, passwordHash: true },
  });
}

// Creates an author, or updates the name and password of an existing one
export function saveAuthor({ username, displayName, passwordHash }) {
  return prisma.user.upsert({
    where: { username },
    update: { displayName, passwordHash },
    create: { username, displayName, passwordHash },
    select: userFields,
  });
}

/* ===== Posts ===== */

export function getPublishedPosts() {
  return prisma.post.findMany({
    where: { published: true },
    select: postFields,
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
  });
}

export function getPostsByAuthor(authorId) {
  return prisma.post.findMany({
    where: { authorId },
    select: postFields,
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
  });
}

export function getPost(id) {
  if (!isValidId(id)) return null;
  return prisma.post.findUnique({ where: { id }, select: postFields });
}

export function createPost(authorId, { title, body, published }) {
  return prisma.post.create({
    data: { title, body, published, publishedAt: published ? new Date() : null, authorId },
    select: postFields,
  });
}

// Changes some fields of a post. The publish date is set the first time it's published.
export function updatePost(post, changes) {
  const data = { ...changes };
  if (changes.published && !post.publishedAt) data.publishedAt = new Date();
  return prisma.post.update({ where: { id: post.id }, data, select: postFields });
}

export async function deletePost(id) {
  await prisma.post.delete({ where: { id } });
}

/* ===== Comments ===== */

export function getComments(postId) {
  return prisma.comment.findMany({
    where: { postId },
    select: commentFields,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
}

export function getComment(postId, id) {
  if (!isValidId(id)) return null;
  return prisma.comment.findFirst({ where: { id, postId }, select: commentFields });
}

export function createComment(postId, { name, body }) {
  return prisma.comment.create({ data: { postId, name, body }, select: commentFields });
}

export function updateComment(id, body) {
  return prisma.comment.update({ where: { id }, data: { body }, select: commentFields });
}

export async function deleteComment(id) {
  await prisma.comment.delete({ where: { id } });
}

export function disconnect() {
  return prisma.$disconnect();
}
