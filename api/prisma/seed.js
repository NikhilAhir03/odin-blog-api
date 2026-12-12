// Creates (or updates) the author account from .env and adds a few sample posts
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';

const { AUTHOR_USERNAME, AUTHOR_PASSWORD, AUTHOR_DISPLAY_NAME } = process.env;

if (!AUTHOR_USERNAME || !AUTHOR_PASSWORD) {
  console.error('Set AUTHOR_USERNAME and AUTHOR_PASSWORD in .env, then run this again.');
  process.exit(1);
}
if (AUTHOR_PASSWORD.length < 8) {
  console.error('AUTHOR_PASSWORD must be at least 8 characters.');
  process.exit(1);
}

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days) => new Date(Date.now() - days * DAY);

const author = await prisma.user.upsert({
  where: { username: AUTHOR_USERNAME },
  update: {
    displayName: AUTHOR_DISPLAY_NAME || AUTHOR_USERNAME,
    passwordHash: await bcrypt.hash(AUTHOR_PASSWORD, 10),
  },
  create: {
    username: AUTHOR_USERNAME,
    displayName: AUTHOR_DISPLAY_NAME || AUTHOR_USERNAME,
    passwordHash: await bcrypt.hash(AUTHOR_PASSWORD, 10),
  },
});
console.log(`Author account "${author.username}" is ready.`);

if ((await prisma.post.count()) === 0) {
  await prisma.post.create({
    data: {
      authorId: author.id,
      title: 'Hello, world',
      body: [
        'This is the first post on the blog. Everything you see here comes from a small REST API built with Express and Prisma.',
        'The reading site and the writing site are two separate front ends. They only talk to the API, so either one could be rebuilt without touching the other.',
      ].join('\n\n'),
      published: true,
      publishedAt: daysAgo(3),
      comments: {
        create: [
          { name: 'Sam', body: 'Congratulations on the launch!' },
          { name: 'Priya', body: 'Looking forward to the next post.' },
        ],
      },
    },
  });
  await prisma.post.create({
    data: {
      authorId: author.id,
      title: 'What I learned building a REST API',
      body: [
        'Designing the routes first made everything else easier. Each resource got its own URL, and the HTTP method says what happens to it.',
        'Authentication uses JSON Web Tokens. The writing site stores the token after logging in and sends it with every request that changes something.',
        'Drafts stay hidden from readers until they are published, and only the author of a post can edit it.',
      ].join('\n\n'),
      published: true,
      publishedAt: daysAgo(1),
      comments: { create: [{ name: 'Alex', body: 'The part about drafts was really useful, thanks.' }] },
    },
  });
  await prisma.post.create({
    data: {
      authorId: author.id,
      title: 'Ideas for next month',
      body: 'A short list of topics to write about next. This one is still a draft, so readers cannot see it yet.',
    },
  });
  console.log('Added three sample posts.');
}

await prisma.$disconnect();
