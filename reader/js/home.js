import { request } from './api.js';
import { element, formatDate, plural } from './format.js';

const list = document.querySelector('#posts');
const status = document.querySelector('#status');

function postCard(post) {
  const item = element('li', 'post-card');

  const heading = element('h2');
  const link = element('a', '', post.title);
  link.href = `post.html?id=${post.id}`;
  heading.append(link);

  const meta = element('p', 'meta');
  const date = element('time', '', formatDate(post.publishedAt));
  date.dateTime = post.publishedAt;
  meta.append(date, element('span', '', post.author.displayName), element('span', '', plural(post.commentCount, 'comment')));

  item.append(heading, meta, element('p', 'excerpt', post.excerpt));
  return item;
}

async function showPosts() {
  try {
    const { posts } = await request('/posts');
    list.replaceChildren(...posts.map(postCard));
    status.textContent = posts.length === 0 ? 'No posts yet. Check back soon.' : '';
    status.hidden = posts.length > 0;
  } catch (err) {
    status.textContent = err.message;
    status.classList.add('error');
  }
}

showPosts();
