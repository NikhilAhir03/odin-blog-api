import jwt from 'jsonwebtoken';
import * as db from '../db/queries.js';

const TOKEN_LIFETIME = '1d';

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), username: user.username }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_LIFETIME,
  });
}

function readToken(req) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// Requires an "Authorization: Bearer <token>" header from a logged-in author
export async function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Log in to do that.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError' ? 'Your login has expired. Log in again.' : 'Log in to do that.';
    return res.status(401).json({ error: message });
  }

  const user = await db.getUserById(Number(payload.sub));
  if (!user) return res.status(401).json({ error: 'Log in to do that.' });
  req.user = user;
  return next();
}

// Lets visitors without a token through, but checks the token when there is one
export function optionalAuth(req, res, next) {
  if (!req.get('authorization')) return next();
  return requireAuth(req, res, next);
}
