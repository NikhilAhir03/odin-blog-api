import { request } from './api.js';
import { getToken, getUser } from './session.js';
import { button, element, formatDateTime, plural, showErrors, showNotice } from './format.js';

const params = new URLSearchParams(window.location.search);
const postId = params.get('id');
let post = null;

const status = document.querySelector('#status');
const editor = document.querySelector('#editor');
const heading = document.querySelector('#editor-heading');
const form = document.querySelector('#post-form');
const errors = document.querySelector('#post-errors');
const titleInput = document.querySelector('#title');
const bodyInput = document.querySelector('#body');
const publishedInput = document.querySelector('#published');
const saveButton = document.querySelector('#save-button');
const deleteButton = document.querySelector('#delete-button');
const meta = document.querySelector('#post-meta');
const commentsSection = document.querySelector('#comments-section');
const commentsHeading = document.querySelector('#comments-heading');
const commentsStatus = document.querySelector('#comments-status');
const commentList = document.querySelector('#comments');

function goToLogin() {
  window.location.href = 'index.html?expired=1';
}

function handleError(err) {
  if (err.status === 401) goToLogin();
  else showNotice(err.message, true);
}

function showPostDetails() {
  heading.textContent = 'Edit post';
  document.title = `Editing ${post.title} | Margin Notes`;
  titleInput.value = post.title;
  bodyInput.value = post.body;
  publishedInput.checked = post.published;
  deleteButton.hidden = false;
  const parts = [`Last saved ${formatDateTime(post.updatedAt)}`];
  if (post.publishedAt) parts.push(`first published ${formatDateTime(post.publishedAt)}`);
  meta.textContent = `${parts.join(', ')}.`;
}

function updateCommentCount() {
  const count = commentList.children.length;
  commentsHeading.textContent = count === 0 ? 'Comments' : plural(count, 'Comment');
  commentsStatus.textContent = count === 0 ? 'No comments on this post yet.' : '';
  commentsStatus.hidden = count > 0;
}

function commentItem(comment) {
  const item = element('li', 'comment');
  const header = element('p', 'comment-meta');
  const date = element('time', '', formatDateTime(comment.createdAt));
  date.dateTime = comment.createdAt;
  header.append(element('strong', '', comment.name), date);

  const text = element('p', 'comment-body', comment.body);
  const actions = element('div', 'button-row');

  const startEditing = () => {
    const box = element('textarea');
    box.value = comment.body;
    box.rows = 3;
    box.maxLength = 1000;
    box.setAttribute('aria-label', `Edit the comment from ${comment.name}`);
    const editErrors = element('div', 'form-errors');
    editErrors.hidden = true;

    const stopEditing = () => {
      box.replaceWith(text);
      editErrors.remove();
      editActions.replaceWith(actions);
    };
    const save = async () => {
      try {
        const result = await request(`/posts/${post.id}/comments/${comment.id}`, {
          method: 'PATCH',
          body: { body: box.value },
        });
        comment.body = result.comment.body;
        text.textContent = comment.body;
        stopEditing();
        showNotice(`Saved the comment from ${comment.name}.`);
      } catch (err) {
        if (err.status === 401) goToLogin();
        else showErrors(editErrors, err.errors.length > 0 ? err.errors.map((e) => e.message) : [err.message]);
      }
    };

    const editActions = element('div', 'button-row');
    editActions.append(button('Save comment', 'button small', save), button('Cancel', 'button small secondary', stopEditing));
    text.replaceWith(box);
    box.before(editErrors);
    actions.replaceWith(editActions);
    box.focus();
  };

  const remove = async () => {
    if (!window.confirm(`Delete the comment from ${comment.name}?`)) return;
    try {
      await request(`/posts/${post.id}/comments/${comment.id}`, { method: 'DELETE' });
      item.remove();
      updateCommentCount();
      showNotice(`Deleted the comment from ${comment.name}.`);
    } catch (err) {
      handleError(err);
    }
  };

  actions.append(button('Edit', 'button small secondary', startEditing), button('Delete', 'button small danger', remove));
  item.append(header, text, actions);
  return item;
}

async function showComments() {
  const { comments } = await request(`/posts/${post.id}/comments`);
  commentList.replaceChildren(...comments.map(commentItem));
  updateCommentCount();
  commentsSection.hidden = false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  saveButton.disabled = true;
  const body = { title: titleInput.value, body: bodyInput.value, published: publishedInput.checked };
  try {
    if (post) {
      ({ post } = await request(`/posts/${post.id}`, { method: 'PATCH', body }));
      showPostDetails();
      errors.hidden = true;
      showNotice(post.published ? 'Saved. The post is published.' : 'Saved as a draft.');
    } else {
      const result = await request('/posts', { method: 'POST', body });
      window.location.replace(`editor.html?id=${result.post.id}&created=1`);
    }
  } catch (err) {
    if (err.status === 401) goToLogin();
    else showErrors(errors, err.errors.length > 0 ? err.errors.map((e) => e.message) : [err.message]);
  } finally {
    saveButton.disabled = false;
  }
});

deleteButton.addEventListener('click', async () => {
  if (!window.confirm(`Delete "${post.title}" and its comments? This can't be undone.`)) return;
  try {
    await request(`/posts/${post.id}`, { method: 'DELETE' });
    window.location.href = 'index.html?deleted=1';
  } catch (err) {
    handleError(err);
  }
});

async function start() {
  if (!getToken()) {
    goToLogin();
    return;
  }
  if (!postId) {
    status.hidden = true;
    editor.hidden = false;
    titleInput.focus();
    return;
  }
  try {
    ({ post } = await request(`/posts/${postId}`));
    if (post.author.id !== getUser()?.id) {
      status.textContent = 'You can only edit your own posts.';
      status.classList.add('error');
      return;
    }
    showPostDetails();
    if (params.has('created')) showNotice(post.published ? 'Post created and published.' : 'Draft created.');
    status.hidden = true;
    editor.hidden = false;
    await showComments();
  } catch (err) {
    if (err.status === 401) goToLogin();
    else {
      status.textContent = err.status === 404 ? 'That post could not be found.' : err.message;
      status.classList.add('error');
    }
  }
}

start();
