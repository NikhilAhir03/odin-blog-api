const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDateTime(isoDate) {
  return dateTimeFormat.format(new Date(isoDate));
}

export function plural(count, word) {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

// Builds an element with a class and text. Text is never parsed as HTML.
export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label, className, onClick) {
  const node = element('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

// Shows a list of messages in a form's error box
export function showErrors(box, messages) {
  const list = element('ul');
  list.append(...messages.map((message) => element('li', '', message)));
  box.replaceChildren(list);
  box.hidden = false;
}

// Shows a short message at the top of the page
export function showNotice(message, isError = false) {
  const notice = document.querySelector('#notice');
  notice.textContent = message;
  notice.classList.toggle('error', isError);
  notice.hidden = false;
}
