import { API_URL } from './config.js';
import { clearLogin, getToken } from './session.js';

export class ApiError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Calls the API with the saved login token and returns its JSON.
// A 401 answer clears the saved login, so the page can ask the author to log in again.
export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach the API. Check that it is running and try again.', 0);
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && auth) clearLogin();
    throw new ApiError(data?.error || 'Something went wrong. Please try again.', response.status, data?.errors || []);
  }
  return data;
}
