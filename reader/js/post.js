import { request } from './api.js';
import { element, formatDate, paragraphs, plural } from './format.js';

const postId = new URLSearchParams(window.location.search).get('id');

const status = document.querySelector('#status');
const article = document.querySelector('#post');
const commentsSection = document.querySelector('#comments-section');
const commentsHeading = document.querySelector('#comments-heading');
const commentList = document.querySelector('#comments');
const noComments = document.querySelector('#no-comments');
const form = document.querySelector('#comment-form');
const nameInput = document.querySelector('#comment-name');
const bodyInput = document.querySelector('#comment-body');
const formErrors = document.querySelector('#form-errors');
const submitButton = form.querySelector('button[type="submit"]');

function showStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle('error', isError);
  status.hidden = false;
}

function commentItem(comment) {
  const item = element('li', 'comment');
  const header = element('p', 'comment-meta');
  const date = element('time', '', formatDate(comment.createdAt));
  date.dateTime = comment.createdAt;
  header.append(element('strong', '', comment.name), date);
  item.append(header, element('p', 'comment-body', comment.body));
  return item;
}

function updateCommentCount() {
  const count = commentList.children.length;
  commentsHeading.textContent = count === 0 ? 'Comments' : plural(count, 'Comment');
  noComments.hidden = count > 0;
}

function showFormErrors(messages) {
  const listEl = element('ul');
  listEl.append(...messages.map((message) => element('li', '', message)));
  formErrors.replaceChildren(listEl);
  formErrors.hidden = false;
}

async function showPost() {
  if (!/^\d+$/.test(postId ?? '')) {
    showStatus('That post could not be found.', true);
    return;
  }
  try {
    const [{ post }, { comments }] = await Promise.all([
      request(`/posts/${postId}`),
      request(`/posts/${postId}/comments`),
    ]);
    document.title = `${post.title} | Margin Notes`;
    document.querySelector('#post-title').textContent = post.title;

    const meta = document.querySelector('#post-meta');
    const date = element('time', '', formatDate(post.publishedAt));
    date.dateTime = post.publishedAt;
    meta.replaceChildren(date, element('span', '', `by ${post.author.displayName}`));
    document.querySelector('#post-body').replaceChildren(...paragraphs(post.body));

    commentList.replaceChildren(...comments.map(commentItem));
    updateCommentCount();
    status.hidden = true;
    article.hidden = false;
    commentsSection.hidden = false;
  } catch (err) {
    showStatus(err.status === 404 ? 'That post could not be found. It may have been removed.' : err.message, true);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  try {
    const { comment } = await request(`/posts/${postId}/comments`, {
      method: 'POST',
      body: { name: nameInput.value, body: bodyInput.value },
    });
    commentList.append(commentItem(comment));
    updateCommentCount();
    bodyInput.value = '';
    formErrors.hidden = true;
  } catch (err) {
    showFormErrors(err.errors.length > 0 ? err.errors.map((e) => e.message) : [err.message]);
  } finally {
    submitButton.disabled = false;
  }
});

showPost();
