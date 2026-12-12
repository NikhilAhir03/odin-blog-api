import { validationResult } from 'express-validator';

// Answers 400 with the list of problems when a request fails validation
export function rejectInvalid(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const seen = new Set();
  const list = [];
  for (const error of errors.array()) {
    if (seen.has(error.path)) continue;
    seen.add(error.path);
    list.push({ field: error.path, message: error.msg });
  }
  return res.status(400).json({ errors: list });
}

// Turns a route parameter into a database id, or null when it isn't one
export function parseId(value) {
  if (typeof value !== 'string' || !/^\d{1,10}$/.test(value)) return null;
  const id = Number(value);
  return id > 0 && id <= 2147483647 ? id : null;
}
