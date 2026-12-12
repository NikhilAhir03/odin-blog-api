// Keeps the login token in localStorage so the author stays logged in between visits
const TOKEN_KEY = 'margin-notes-token';
const USER_KEY = 'margin-notes-user';

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable, for example in some private windows
  }
}

export function getToken() {
  return read(TOKEN_KEY);
}

export function getUser() {
  try {
    return JSON.parse(read(USER_KEY));
  } catch {
    return null;
  }
}

export function saveLogin(token, user) {
  write(TOKEN_KEY, token);
  write(USER_KEY, JSON.stringify(user));
}

export function clearLogin() {
  write(TOKEN_KEY, null);
  write(USER_KEY, null);
}
