// Instagram Graph API helpers (taken over from Fronta ingest/). Token: system user of the business portfolio, never printed.
export const API = `https://${process.env.IG_API_HOST || 'graph.facebook.com'}/${process.env.IG_API_VERSION || 'v23.0'}`;
export const TOKEN = process.env.IG_ACCESS_TOKEN;
export const USER = process.env.IG_USER_ID;

export async function ig(path, params = {}) {
  const url = new URL(path.startsWith('http') ? path : `${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  if (!url.searchParams.has('access_token')) url.searchParams.set('access_token', TOKEN);
  const j = await (await fetch(url)).json();
  if (j.error) throw new Error(`IG ${path.split('?')[0].slice(0, 60)}: ${j.error.message}`);
  return j;
}

export async function igPost(path, params = {}) {
  const u = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries({ ...params, access_token: TOKEN })) u.searchParams.set(k, v);
  const j = await (await fetch(u, { method: 'POST' })).json();
  if (j.error) throw new Error(`IG POST ${path}: ${j.error.message}`);
  return j;
}

// all our posts (up to IG_SCAN), comments are fetched only where comments_count changed (+ the newest IG_RECENT always)
export async function mediaToPoll(state) {
  const scan = Number(process.env.IG_SCAN || 100), recent = Number(process.env.IG_RECENT || 5);
  const known = (state.mediaCounts ||= {});
  const out = [];
  let page = await ig(`${USER}/media`, { fields: 'id,comments_count', limit: Math.min(scan, 100) });
  let n = 0;
  for (;;) {
    for (const m of page.data || []) { if (n < recent || known[m.id] !== m.comments_count) out.push({ id: m.id, count: m.comments_count }); n++; }
    if (n >= scan || !page.paging?.next) break;
    page = await ig(page.paging.next);
  }
  return out;
}

// comments and the replies under them; our own comments are skipped (the bot must not enlist itself)
const C_FIELDS = 'id,text,username,timestamp,from';
export async function* comments(mediaId, ownId) {
  const item = (c, parent = null) => ({ id: c.id, text: c.text || '', username: c.username || c.from?.username, userId: c.from?.id || null, timestamp: c.timestamp, mediaId, replyTo: parent || c.id });
  let page = await ig(`${mediaId}/comments`, { fields: `${C_FIELDS},replies.limit(50){${C_FIELDS}}`, limit: 50 });
  for (;;) {
    for (const c of page.data || []) {
      if (c.from?.id !== ownId) yield item(c);
      let rp = c.replies;
      while (rp) {
        for (const x of rp.data || []) if (x.from?.id !== ownId) yield item(x, c.id);
        rp = rp.paging?.next ? await ig(rp.paging.next) : null;
      }
    }
    if (!page.paging?.next) break;
    page = await ig(page.paging.next);
  }
}
