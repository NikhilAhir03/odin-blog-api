import bcrypt from 'bcryptjs';
import { body } from 'express-validator';
import * as db from '../db/queries.js';
import { signToken } from '../lib/auth.js';
import { rejectInvalid } from '../lib/validation.js';

// Compared against when the username doesn't exist, so a failed login
// takes the same time whether or not the account is real.
const DUMMY_HASH = bcrypt.hashSync('this-is-not-a-real-password', 10);

export const logIn = [
  body('username')
    .isString()
    .withMessage('Enter your username.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Enter your username.'),
  body('password').isString().withMessage('Enter your password.').bail().notEmpty().withMessage('Enter your password.'),
  rejectInvalid,
  async (req, res) => {
    const user = await db.getUserByUsername(req.body.username);
    const match = await bcrypt.compare(req.body.password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !match) {
      return res.status(401).json({ error: 'Incorrect username or password.' });
    }
    const { id, username, displayName } = user;
    return res.json({ token: signToken(user), user: { id, username, displayName } });
  },
];

export function showCurrentUser(req, res) {
  res.json({ user: req.user });
}
