const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' });

export function formatDate(isoDate) {
  return dateFormat.format(new Date(isoDate));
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

// Splits text into paragraphs on blank lines
export function paragraphs(text) {
  return text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => element('p', '', part));
}
