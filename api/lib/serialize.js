// Shapes database rows into the JSON the API sends

const EXCERPT_LENGTH = 220;

export function excerptOf(body) {
  const text = body.replace(/\s+/g, ' ').trim();
  if (text.length <= EXCERPT_LENGTH) return text;
  const cut = text.slice(0, EXCERPT_LENGTH);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 120 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:!?-]+$/, '')}...`;
}

export function postSummary(post) {
  return {
    id: post.id,
    title: post.title,
    excerpt: excerptOf(post.body),
    published: post.published,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: post.author,
    commentCount: post._count.comments,
  };
}

export function postDetails(post) {
  const { excerpt, ...summary } = postSummary(post);
  return { ...summary, body: post.body };
}
