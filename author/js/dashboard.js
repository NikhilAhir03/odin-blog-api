import { request } from './api.js';
import { clearLogin, getToken, getUser, saveLogin } from './session.js';
import { button, element, formatDateTime, plural, showErrors, showNotice } from './format.js';

const notice = document.querySelector('#notice');
const account = document.querySelector('#account');
const signedInAs = document.querySelector('#signed-in-as');
const loginSection = document.querySelector('#login-section');
const loginForm = document.querySelector('#login-form');
const loginErrors = document.querySelector('#login-errors');
const usernameInput = document.querySelector('#username');
const passwordInput = document.querySelector('#password');
const dashboard = document.querySelector('#dashboard');
const status = document.querySelector('#status');
const tableWrap = document.querySelector('#table-wrap');
const rows = document.querySelector('#post-rows');

function showLogin(message) {
  account.hidden = true;
  dashboard.hidden = true;
  loginSection.hidden = false;
  if (message) showNotice(message);
  usernameInput.focus();
}

function handleError(err) {
  if (err.status === 401) {
    showLogin('Your login has expired. Please log in again.');
  } else {
    showNotice(err.message, true);
  }
}

async function togglePublished(post) {
  try {
    await request(`/posts/${post.id}`, { method: 'PATCH', body: { published: !post.published } });
    showNotice(post.published ? `"${post.title}" is now a draft.` : `"${post.title}" is published.`);
    await showPosts();
  } catch (err) {
    handleError(err);
  }
}

async function deletePost(post) {
  if (!window.confirm(`Delete "${post.title}" and its comments? This can't be undone.`)) return;
  try {
    await request(`/posts/${post.id}`, { method: 'DELETE' });
    showNotice(`Deleted "${post.title}".`);
    await showPosts();
  } catch (err) {
    handleError(err);
  }
}

function postRow(post) {
  const row = element('tr');

  const titleCell = element('td', 'title-cell');
  const link = element('a', '', post.title);
  link.href = `editor.html?id=${post.id}`;
  titleCell.append(link);

  const statusCell = element('td');
  statusCell.append(element('span', `badge ${post.published ? 'published' : 'draft'}`, post.published ? 'Published' : 'Draft'));

  const editedCell = element('td', 'nowrap');
  const edited = element('time', '', formatDateTime(post.updatedAt));
  edited.dateTime = post.updatedAt;
  editedCell.append(edited);

  const actions = element('td', 'actions');
  actions.append(
    button(post.published ? 'Unpublish' : 'Publish', 'button small secondary', () => togglePublished(post)),
    button('Delete', 'button small danger', () => deletePost(post)),
  );

  row.append(titleCell, statusCell, editedCell, element('td', '', plural(post.commentCount, 'comment')), actions);
  return row;
}

async function showPosts() {
  try {
    const { posts } = await request('/me/posts');
    rows.replaceChildren(...posts.map(postRow));
    tableWrap.hidden = posts.length === 0;
    status.textContent = posts.length === 0 ? 'You have no posts yet. Write your first one!' : '';
    status.hidden = posts.length > 0;
  } catch (err) {
    handleError(err);
  }
}

async function showDashboard() {
  signedInAs.textContent = `Signed in as ${getUser()?.displayName ?? ''}`;
  account.hidden = false;
  loginSection.hidden = true;
  dashboard.hidden = false;
  status.textContent = 'Loading your posts...';
  status.hidden = false;
  await showPosts();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const { token, user } = await request('/auth/login', {
      method: 'POST',
      body: { username: usernameInput.value, password: passwordInput.value },
      auth: false,
    });
    saveLogin(token, user);
    loginErrors.hidden = true;
    notice.hidden = true;
    passwordInput.value = '';
    await showDashboard();
  } catch (err) {
    showErrors(loginErrors, err.errors.length > 0 ? err.errors.map((e) => e.message) : [err.message]);
  }
});

document.querySelector('#log-out').addEventListener('click', () => {
  clearLogin();
  showLogin('You have logged out.');
});

async function start() {
  const params = new URLSearchParams(window.location.search);
  if (params.has('deleted')) showNotice('The post was deleted.');

  if (!getToken()) {
    showLogin(params.has('expired') ? 'Your login has expired. Please log in again.' : '');
    return;
  }
  try {
    const { user } = await request('/auth/me');
    saveLogin(getToken(), user);
    await showDashboard();
  } catch (err) {
    if (err.status === 401) showLogin('Your login has expired. Please log in again.');
    else showLogin(err.message);
  }
}

start();
