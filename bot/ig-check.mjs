// Read-only check of the Instagram token: who we are, how many posts, comments on the latest post.
// Prints no secrets. Tries both API hosts (Instagram login and Facebook/Unified login tokens differ).
const T = process.env.IG_ACCESS_TOKEN, ID = process.env.IG_USER_ID;
if (!T) { console.log('IG_ACCESS_TOKEN is missing'); process.exit(1); }
const V = 'v23.0';
async function get(host, path, params = {}) {
  const u = new URL(`https://${host}/${V}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set('access_token', T);
  const r = await fetch(u); const j = await r.json().catch(() => ({}));
  return { ok: r.ok, j };
}
const clean = (e) => e?.error ? `${e.error.type || ''} ${e.error.code || ''}: ${e.error.message || ''}`.replace(/access_token=[^&\s]+/g, 'access_token=***') : '';
let host = null, uid = ID;
for (const h of ['graph.instagram.com', 'graph.facebook.com']) {
  const path = uid ? uid : 'me';
  const fields = h === 'graph.instagram.com' && !uid ? 'user_id,username,account_type,media_count,followers_count' : 'id,username,media_count,followers_count';
  const r = await get(h, path, { fields });
  console.log(`${h} /${uid ? 'IG_USER_ID' : 'me'}:`, r.ok ? JSON.stringify(r.j) : clean(r.j));
  if (r.ok && r.j.username) { host = h; uid = uid || r.j.user_id || r.j.id; break; }
}
if (!host && !ID) { // Facebook-style token: find the IG account through the pages
  const r = await get('graph.facebook.com', 'me/accounts', { fields: 'name,instagram_business_account{id,username}' });
  console.log('graph.facebook.com /me/accounts:', r.ok ? JSON.stringify(r.j.data?.map((p) => ({ page: p.name, ig: p.instagram_business_account }))) : clean(r.j));
}
if (!host) process.exit(1);
console.log(`OK host=${host} IG_USER_ID=${uid} (IG_USER_ID secret ${ID ? 'set' + (ID === String(uid) ? ' and matches' : ' but DIFFERENT') : 'not set'})`);
const m = await get(host, `${uid}/media`, { fields: 'id,caption,timestamp,comments_count,like_count', limit: 3 });
console.log('latest media:', m.ok ? JSON.stringify(m.j.data?.map((x) => ({ t: x.timestamp, comments: x.comments_count, likes: x.like_count, caption: (x.caption || '').slice(0, 40) }))) : clean(m.j));
const first = m.j?.data?.[0];
if (first) {
  const c = await get(host, `${first.id}/comments`, { fields: 'id,text,username,timestamp', limit: 5 });
  console.log('comments on latest:', c.ok ? `${c.j.data?.length ?? 0} read OK` : clean(c.j));
}
