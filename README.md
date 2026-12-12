# Margin Notes: Blog API

A blog split into three apps, built for the
[Blog API project](https://www.theodinproject.com/lessons/node-path-nodejs-blog-api)
in The Odin Project's NodeJS course:

| Folder | What it is |
| --- | --- |
| [`api/`](api) | A REST API built with Express, Prisma and PostgreSQL. Authors log in with JSON Web Tokens. |
| [`reader/`](reader) | The public blog. Lists published posts, shows a post with its comments, and lets anyone leave a comment. |
| [`author/`](author) | The writing site. Authors log in, write drafts, publish or unpublish posts, and edit or delete comments. |

The two front ends are plain HTML, CSS and JavaScript. They only talk to the
API, so either one can be rebuilt without touching the other.

## Features

- Posts have a title, a body, a published flag and a publish date. Drafts are
  stored in the database but only their author can see them.
- Anyone can comment on a published post with a name and a message.
- Authors can only change their own posts and the comments on them.
- Login returns a JSON Web Token, which the writing site keeps in
  `localStorage` and sends in an `Authorization: Bearer` header. Tokens last one
  day, and an expired token sends the author back to the login form.
- Requests are validated, and errors come back as JSON with a message for each
  field.
- Only the sites listed in `CLIENT_ORIGINS` can call the API from a browser.

## API

| Method | Path | Login | What it does |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | | Log in with `username` and `password`. Returns `{ token, user }` |
| GET | `/api/auth/me` | Yes | The logged-in author |
| GET | `/api/posts` | | Published posts, newest first, with excerpts and comment counts |
| GET | `/api/posts/:postId` | | One post. Drafts are only returned to their author |
| POST | `/api/posts` | Yes | Create a post from `title`, `body` and optional `published` |
| PATCH | `/api/posts/:postId` | Yes | Change the `title`, `body` or `published` value of your post |
| DELETE | `/api/posts/:postId` | Yes | Delete your post and its comments |
| GET | `/api/me/posts` | Yes | All of your posts, drafts included |
| GET | `/api/posts/:postId/comments` | | Comments on a post, oldest first |
| POST | `/api/posts/:postId/comments` | | Comment on a published post with `name` and `body` |
| PATCH | `/api/posts/:postId/comments/:commentId` | Yes | Edit a comment on your post |
| DELETE | `/api/posts/:postId/comments/:commentId` | Yes | Delete a comment on your post |

Errors look like `{ "error": "Post not found." }`, or for invalid input:

```json
{ "errors": [{ "field": "title", "message": "Give the post a title." }] }
```

## Running it locally

You need Node.js 22.12 or newer and PostgreSQL.

### 1. The API

```bash
cd api
npm install
cp .env.example .env
```

Fill in `.env`: the database URL, a random `JWT_SECRET`, and the username and
password for your author account. Then create the tables, generate the Prisma
client, add the author (plus three sample posts) and start the server:

```bash
npx prisma migrate dev
npx prisma generate
npm run seed
npm run dev
```

The API runs on http://localhost:3000/api. Running `npm run seed` again
updates the author's name and password without adding more posts.

### 2. The two sites

Serve each folder with any static file server. For example, from the project
root:

```bash
npx serve reader --listen 5173
npx serve author --listen 5174
```

Open http://localhost:5173 to read the blog and http://localhost:5174 to write.
If the API runs somewhere else, change `API_URL` in `reader/js/config.js` and
`author/js/config.js`, and add the sites' addresses to `CLIENT_ORIGINS`.

## Tests

The API tests cover logging in, tokens, drafts, publishing, comments and who
may change what. They delete all data first, so they only run against a
database whose name contains `test`:

```bash
cd api
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/blog_test npx prisma migrate deploy
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/blog_test npm test
```

GitHub Actions runs the migrations, the tests and the seed script on every push.

## Deploying

1. Deploy `api/` to a Node host with a PostgreSQL database (Render, Railway,
   Koyeb and similar). Use `npm install && npx prisma generate && npx prisma migrate deploy`
   as the build command and `npm start` as the start command, and set the same
   variables as in `.env.example`.
2. Put the API's address in both `config.js` files and deploy `reader/` and
   `author/` to any static host, such as GitHub Pages or Netlify.
3. Add both sites' addresses to the API's `CLIENT_ORIGINS`.
