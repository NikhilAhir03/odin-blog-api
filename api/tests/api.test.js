import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import request from 'supertest';

// The tests delete all data first, so they only run against a test database
const databaseName = new URL(process.env.DATABASE_URL ?? 'postgresql://unset/').pathname;
if (!/test/i.test(databaseName)) {
  throw new Error('Set DATABASE_URL to a separate test database whose name contains "test".');
}

process.env.JWT_SECRET ||= 'secret-for-tests-only';
process.env.CLIENT_ORIGINS = 'http://localhost:5173, http://localhost:5174/';

const { default: app, shutdown } = await import('../app.js');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const api = request(app);

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

async function addAuthor(username, displayName, password) {
  const { rows } = await pool.query(
    'INSERT INTO users (username, display_name, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [username, displayName, await bcrypt.hash(password, 4)],
  );
  return rows[0].id;
}

async function logIn(username, password) {
  const res = await api.post('/api/auth/login').send({ username, password });
  assert.equal(res.status, 200);
  return res.body.token;
}

let adaId;
let graceId;
let adaToken;
let graceToken;

before(async () => {
  await pool.query('TRUNCATE users, posts, comments RESTART IDENTITY CASCADE');
  adaId = await addAuthor('ada', 'Ada Lovelace', 'analytical-engine');
  graceId = await addAuthor('grace', 'Grace Hopper', 'compiler-pioneer');
});

after(async () => {
  await pool.end();
  await shutdown();
});

describe('basics', () => {
  it('describes itself', async () => {
    const res = await api.get('/api');
    assert.equal(res.status, 200);
    assert.equal(res.body.name, 'Blog API');
  });

  it('answers unknown routes with JSON 404s', async () => {
    const res = await api.get('/api/nothing-here');
    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: 'Not found.' });
  });

  it('rejects broken JSON', async () => {
    const res = await api.post('/api/auth/login').set('Content-Type', 'application/json').send('{"username": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'The request body is not valid JSON.');
  });

  it('allows only the configured sites to call it from a browser', async () => {
    let res = await api.get('/api/posts').set('Origin', 'http://localhost:5174');
    assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5174');
    res = await api.get('/api/posts').set('Origin', 'https://evil.example.com');
    assert.equal(res.headers['access-control-allow-origin'], undefined);
    res = await api.options('/api/posts').set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'PATCH').set('Access-Control-Request-Headers', 'Authorization, Content-Type');
    assert.equal(res.status, 204);
    assert.match(res.headers['access-control-allow-headers'], /Authorization/i);
  });
});

describe('logging in', () => {
  it('needs both fields', async () => {
    const res = await api.post('/api/auth/login').send({});
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.errors.map((e) => e.field), ['username', 'password']);
  });

  it('rejects a wrong password or an unknown user', async () => {
    let res = await api.post('/api/auth/login').send({ username: 'ada', password: 'wrong-password' });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Incorrect username or password.');
    res = await api.post('/api/auth/login').send({ username: 'nobody', password: 'whatever123' });
    assert.equal(res.status, 401);
  });

  it('returns a token and the user, without the password hash', async () => {
    const res = await api.post('/api/auth/login').send({ username: 'ADA', password: 'analytical-engine' });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.user, { id: adaId, username: 'ada', displayName: 'Ada Lovelace' });
    assert.equal(typeof res.body.token, 'string');
    assert.doesNotMatch(JSON.stringify(res.body), /password/i);
    adaToken = res.body.token;
    graceToken = await logIn('grace', 'compiler-pioneer');
  });

  it('knows who the token belongs to', async () => {
    let res = await api.get('/api/auth/me').set(bearer(adaToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.user.username, 'ada');

    res = await api.get('/api/auth/me');
    assert.equal(res.status, 401);
    res = await api.get('/api/auth/me').set(bearer('not-a-real-token'));
    assert.equal(res.status, 401);
    res = await api.get('/api/auth/me').set('Authorization', adaToken);
    assert.equal(res.status, 401, 'the Bearer prefix is required');
  });

  it('rejects expired, forged and orphaned tokens', async () => {
    const expired = jwt.sign({ sub: String(adaId), exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
    let res = await api.get('/api/auth/me').set(bearer(expired));
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Your login has expired. Log in again.');

    const forged = jwt.sign({ sub: String(adaId) }, 'some-other-secret');
    res = await api.get('/api/auth/me').set(bearer(forged));
    assert.equal(res.status, 401);

    const unsigned = jwt.sign({ sub: String(adaId) }, null, { algorithm: 'none' });
    res = await api.get('/api/auth/me').set(bearer(unsigned));
    assert.equal(res.status, 401);

    const ghost = jwt.sign({ sub: '999999' }, process.env.JWT_SECRET);
    res = await api.get('/api/auth/me').set(bearer(ghost));
    assert.equal(res.status, 401);
  });
});

describe('posts', () => {
  let draftId;
  let publishedId;

  it('need a login to be written', async () => {
    const res = await api.post('/api/posts').send({ title: 'Hi', body: 'There' });
    assert.equal(res.status, 401);
  });

  it('are validated', async () => {
    let res = await api.post('/api/posts').set(bearer(adaToken)).send({ title: '  ', body: '', published: 'yes' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.errors, [
      { field: 'title', message: 'Give the post a title.' },
      { field: 'body', message: 'Write something in the post.' },
      { field: 'published', message: '"published" must be true or false.' },
    ]);
    res = await api.post('/api/posts').set(bearer(adaToken)).send({ title: 'x'.repeat(151), body: 'ok' });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].message, 'Titles can be up to 150 characters.');
  });

  it('start as drafts', async () => {
    const res = await api.post('/api/posts').set(bearer(adaToken)).send({ title: '  My first draft ', body: 'Just an idea for now.' });
    assert.equal(res.status, 201);
    assert.equal(res.headers.location, `/api/posts/${res.body.post.id}`);
    assert.equal(res.body.post.title, 'My first draft');
    assert.equal(res.body.post.published, false);
    assert.equal(res.body.post.publishedAt, null);
    assert.deepEqual(res.body.post.author, { id: adaId, displayName: 'Ada Lovelace' });
    assert.equal(res.body.post.commentCount, 0);
    draftId = res.body.post.id;
  });

  it('can be published straight away', async () => {
    const body = `${'A long paragraph about engines. '.repeat(12)}\n\nA second paragraph.`;
    const res = await api.post('/api/posts').set(bearer(adaToken)).send({ title: 'Notes on engines', body, published: true });
    assert.equal(res.status, 201);
    assert.equal(res.body.post.published, true);
    assert.ok(Date.parse(res.body.post.publishedAt) > Date.now() - 60000);
    assert.equal(res.body.post.body, body.trim());
    publishedId = res.body.post.id;
  });

  it('hide drafts from readers', async () => {
    const list = await api.get('/api/posts');
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.posts.map((p) => p.id), [publishedId]);
    const [summary] = list.body.posts;
    assert.ok(summary.excerpt.length <= 223 && summary.excerpt.endsWith('...'));
    assert.equal(summary.body, undefined, 'the list only has excerpts');

    assert.equal((await api.get(`/api/posts/${draftId}`)).status, 404);
    assert.equal((await api.get(`/api/posts/${draftId}`).set(bearer(graceToken))).status, 404);
    assert.equal((await api.get(`/api/posts/${draftId}/comments`)).status, 404);

    const own = await api.get(`/api/posts/${draftId}`).set(bearer(adaToken));
    assert.equal(own.status, 200);
    assert.equal(own.body.post.body, 'Just an idea for now.');
  });

  it("list all of the author's own posts", async () => {
    let res = await api.get('/api/me/posts').set(bearer(adaToken));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.posts.map((p) => p.id).sort(), [draftId, publishedId].sort());
    res = await api.get('/api/me/posts').set(bearer(graceToken));
    assert.deepEqual(res.body.posts, []);
    assert.equal((await api.get('/api/me/posts')).status, 401);
  });

  it('can be edited and published by their author', async () => {
    let res = await api.patch(`/api/posts/${draftId}`).set(bearer(adaToken)).send({ title: 'Ready now' });
    assert.equal(res.status, 200);
    assert.equal(res.body.post.title, 'Ready now');
    assert.equal(res.body.post.body, 'Just an idea for now.');
    assert.equal(res.body.post.published, false);

    res = await api.patch(`/api/posts/${draftId}`).set(bearer(adaToken)).send({ published: true });
    assert.equal(res.body.post.published, true);
    const firstPublished = res.body.post.publishedAt;
    assert.ok(firstPublished);

    res = await api.patch(`/api/posts/${draftId}`).set(bearer(adaToken)).send({ published: false });
    assert.equal(res.body.post.published, false);
    res = await api.patch(`/api/posts/${draftId}`).set(bearer(adaToken)).send({ published: true });
    assert.equal(res.body.post.publishedAt, firstPublished, 'publishing again keeps the first date');

    const list = await api.get('/api/posts');
    assert.equal(list.body.posts.length, 2);
  });

  it('reject empty or invalid edits', async () => {
    let res = await api.patch(`/api/posts/${draftId}`).set(bearer(adaToken)).send({});
    assert.equal(res.status, 400);
    res = await api.patch(`/api/posts/${draftId}`).set(bearer(adaToken)).send({ title: '' });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].field, 'title');
  });

  it("can't be changed by other authors", async () => {
    let res = await api.patch(`/api/posts/${publishedId}`).set(bearer(graceToken)).send({ title: 'Mine now' });
    assert.equal(res.status, 403);
    assert.equal(res.body.error, 'You can only change your own posts.');
    res = await api.delete(`/api/posts/${publishedId}`).set(bearer(graceToken));
    assert.equal(res.status, 403);
    res = await api.patch(`/api/posts/${publishedId}`).send({ title: 'Anonymous edit' });
    assert.equal(res.status, 401);
  });

  it('answer 404 for ids that do not exist', async () => {
    for (const id of ['999999', 'abc', '0', '99999999999']) {
      assert.equal((await api.get(`/api/posts/${id}`)).status, 404, id);
    }
  });

  describe('comments', () => {
    let commentId;

    it('can be left by anyone on published posts', async () => {
      let res = await api.post(`/api/posts/${publishedId}/comments`).send({ name: ' Sam ', body: ' Great post! ' });
      assert.equal(res.status, 201);
      assert.equal(res.body.comment.name, 'Sam');
      assert.equal(res.body.comment.body, 'Great post!');
      commentId = res.body.comment.id;

      res = await api.post(`/api/posts/${publishedId}/comments`).send({ name: 'Priya', body: 'Thanks for writing this.' });
      assert.equal(res.status, 201);

      const list = await api.get(`/api/posts/${publishedId}/comments`);
      assert.deepEqual(list.body.comments.map((c) => c.name), ['Sam', 'Priya']);
      const posts = await api.get('/api/posts');
      assert.equal(posts.body.posts.find((p) => p.id === publishedId).commentCount, 2);
    });

    it('are validated', async () => {
      const res = await api.post(`/api/posts/${publishedId}/comments`).send({ name: '', body: 'x'.repeat(1001) });
      assert.equal(res.status, 400);
      assert.deepEqual(res.body.errors, [
        { field: 'name', message: 'Tell us your name.' },
        { field: 'body', message: 'Comments can be up to 1,000 characters.' },
      ]);
    });

    it("can't be left on drafts", async () => {
      const draft = await api.post('/api/posts').set(bearer(adaToken)).send({ title: 'Secret', body: 'Not yet' });
      const res = await api.post(`/api/posts/${draft.body.post.id}/comments`).send({ name: 'Sam', body: 'Hello?' });
      assert.equal(res.status, 404);
    });

    it("can be edited and deleted by the post's author only", async () => {
      let res = await api.patch(`/api/posts/${publishedId}/comments/${commentId}`).send({ body: 'Edited' });
      assert.equal(res.status, 401);
      res = await api.patch(`/api/posts/${publishedId}/comments/${commentId}`).set(bearer(graceToken)).send({ body: 'Edited' });
      assert.equal(res.status, 403);

      res = await api.patch(`/api/posts/${publishedId}/comments/${commentId}`).set(bearer(adaToken)).send({ body: 'Great post! (edited)' });
      assert.equal(res.status, 200);
      assert.equal(res.body.comment.body, 'Great post! (edited)');
      assert.equal(res.body.comment.name, 'Sam');

      res = await api.patch(`/api/posts/${draftId}/comments/${commentId}`).set(bearer(adaToken)).send({ body: 'Wrong post' });
      assert.equal(res.status, 404, 'the comment has to belong to the post in the URL');

      res = await api.delete(`/api/posts/${publishedId}/comments/${commentId}`).set(bearer(graceToken));
      assert.equal(res.status, 403);
      res = await api.delete(`/api/posts/${publishedId}/comments/${commentId}`).set(bearer(adaToken));
      assert.equal(res.status, 204);
      res = await api.delete(`/api/posts/${publishedId}/comments/${commentId}`).set(bearer(adaToken));
      assert.equal(res.status, 404);

      const list = await api.get(`/api/posts/${publishedId}/comments`);
      assert.deepEqual(list.body.comments.map((c) => c.name), ['Priya']);
    });
  });

  it('can be deleted with their comments', async () => {
    const res = await api.delete(`/api/posts/${publishedId}`).set(bearer(adaToken));
    assert.equal(res.status, 204);
    assert.equal((await api.get(`/api/posts/${publishedId}`)).status, 404);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM comments WHERE post_id = $1', [publishedId]);
    assert.equal(rows[0].n, 0);
  });

  it('disappear when their author is deleted', async () => {
    await pool.query('DELETE FROM users WHERE id = $1', [graceId]);
    const res = await api.get('/api/auth/me').set(bearer(graceToken));
    assert.equal(res.status, 401);
  });
});
