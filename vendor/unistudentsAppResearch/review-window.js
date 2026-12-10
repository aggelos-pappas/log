export function reviewDate(review) {
  return Date.parse(review.updated ?? review.date);
}

export async function collectReviewWindow({ readPage, since, limit = Infinity, maxPages }) {
  const cutoff = Date.parse(since);
  const reviews = new Map();
  const seen = new Set();
  const cursors = new Set();
  let cursor;
  let pages = 0;
  let stopReason = 'page_limit';
  let error;

  while (pages < maxPages) {
    let response;
    try {
      response = await readPage(pages + 1, cursor);
    } catch (failure) {
      error = failure;
      stopReason = 'request_failed';
      break;
    }
    pages++;
    let crossedCutoff = false;
    for (const review of response.rows) {
      if (!review.id || seen.has(String(review.id))) continue;
      seen.add(String(review.id));
      const date = reviewDate(review);
      if (date < cutoff) crossedCutoff = true;
      if (date >= cutoff && typeof review.text === 'string' && review.text.trim()) {
        reviews.set(String(review.id), review);
      }
    }
    if (reviews.size > limit || (reviews.size === limit && !crossedCutoff && response.next)) {
      stopReason = 'review_limit';
      break;
    }
    if (crossedCutoff || !response.next) {
      stopReason = crossedCutoff ? 'date_cutoff' : 'source_exhausted';
      break;
    }
    if (cursors.has(response.next)) {
      stopReason = 'repeated_cursor';
      break;
    }
    cursors.add(response.next);
    cursor = response.next;
  }
  return {
    rows: [...reviews.values()].sort((a, b) => reviewDate(b) - reviewDate(a)).slice(0, limit),
    pages,
    stopReason,
    error
  };
}
