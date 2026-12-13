// Instagram publishing (Content Publishing API) from marketing/queue.json (taken over from Fronta ingest/publish.mjs).
// Only items approved by the user go into the queue. Files are served from the site: <MEDIA_URL>/<file>
// (images from media/ in git; videos are not in git: tools/build-site.sh downloads them from the GitHub Release "media").
// Usage: node bot/publish.mjs --due (loop: items whose publishAt passed) | node bot/publish.mjs <id> ...
import fs from 'node:fs';
import path from 'node:path';
import { TOKEN, USER, ig, igPost } from './ig.js';
import { ROOT, loadState, saveState } from './state.mjs';

const QUEUE = path.join(ROOT, 'marketing', 'queue.json');
// the new domain first; until its certificate is ready (or when it breaks) the Firebase address serves the same files
const BASES = process.env.MEDIA_URL ? [process.env.MEDIA_URL] : ['https://pixkicker.app/media', 'https://pixkicker.web.app/media'];
let MEDIA = BASES[0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = (q) => fs.writeFileSync(QUEUE, `${JSON.stringify(q, null, 2)}\n`);

async function live(item) {
  for (const base of BASES) {
    let ok = true;
    for (const f of item.files) { const r = await fetch(`${base}/${f}`, { method: 'HEAD' }).catch(() => null); if (!r?.ok) { ok = false; break; } }
    if (ok) { MEDIA = base; return true; }
  }
  return false;
}
async function waitReady(id) {
  for (let i = 0; i < 60; i++) {
    const s = await ig(id, { fields: 'status_code,status' });
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`container ${id}: ${s.status_code} ${s.status || ''}`);
    await sleep(5000);
  }
  throw new Error(`container ${id}: processing takes too long`);
}
async function publish(item) {
  const url = (f) => `${MEDIA}/${f}`;
  let creation;
  if (item.type === 'reel') creation = (await igPost(`${USER}/media`, { media_type: 'REELS', video_url: url(item.files[0]), caption: item.caption, share_to_feed: 'true' })).id;
  else if (item.type === 'image') creation = (await igPost(`${USER}/media`, { image_url: url(item.files[0]), caption: item.caption })).id;
  else if (item.type === 'carousel') {
    const kids = [];
    for (const f of item.files) { const id = (await igPost(`${USER}/media`, { image_url: url(f), is_carousel_item: 'true' })).id; await waitReady(id); kids.push(id); }
    creation = (await igPost(`${USER}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption: item.caption })).id;
  } else if (item.type === 'story') {
    const f = item.files[0];
    creation = (await igPost(`${USER}/media`, { media_type: 'STORIES', ...(/\.mp4$/i.test(f) ? { video_url: url(f) } : { image_url: url(f) }) })).id;
  } else throw new Error(`unknown type ${item.type}`);
  await waitReady(creation);
  const media = await igPost(`${USER}/media_publish`, { creation_id: creation });
  const info = await ig(media.id, { fields: 'permalink' }).catch(() => ({}));
  return { id: media.id, permalink: info.permalink, at: new Date().toISOString() };
}

async function main() {
  if (!fs.existsSync(QUEUE)) return console.log('no queue');
  const q = JSON.parse(fs.readFileSync(QUEUE, 'utf8'));
  const args = process.argv.slice(2);
  const todo = args[0] === '--due'
    ? q.items.filter((i) => !i.published && i.publishAt && Date.parse(i.publishAt) <= Date.now())
    : args.map((id) => q.items.find((i) => i.id === id)).filter(Boolean);
  if (!todo.length) return console.log('nothing to publish');
  if (!TOKEN || !USER) throw new Error('IG_ACCESS_TOKEN / IG_USER_ID missing');
  const done = new Set((process.env.PUBLISHED_LOG && fs.existsSync(process.env.PUBLISHED_LOG) ? fs.readFileSync(process.env.PUBLISHED_LOG, 'utf8') : '').split('\n').filter(Boolean));
  for (const item of todo) {
    if (item.published || done.has(item.id)) { console.log(`= ${item.id}: already published`); continue; }
    if (process.env.DRY_RUN) { console.log(`(dry) ${item.id}: ${item.type} ${item.files.join(', ')}`); continue; }
    if (!(await live(item))) { console.log(`… ${item.id}: file not on ${MEDIA} yet, next round`); if (process.env.NEED_DEPLOY) fs.writeFileSync(process.env.NEED_DEPLOY, item.id); continue; }
    if ((item.fails || 0) >= 6) { console.log(`✖ ${item.id}: gave up after 6 tries: ${item.lastError}`); continue; }
    try { item.published = await publish(item); } catch (e) {
      item.fails = (item.fails || 0) + 1; item.lastError = `${new Date().toISOString()} ${String(e.message).slice(0, 300)}`;
      save(q); console.error(`✖ ${item.id}: ${item.lastError}`); process.exitCode = 1; continue;
    }
    delete item.fails; delete item.lastError;
    if (process.env.PUBLISHED_LOG) fs.appendFileSync(process.env.PUBLISHED_LOG, `${item.id}\n`);
    save(q); console.log(`✓ ${item.id}: ${item.published.permalink}`);
    if (item.train) { const st = loadState(); (st.trainPosts ||= []).push(item.published.id); if (item.train === 'once') (st.trainOncePosts ||= []).push(item.published.id); saveState(st); console.log(`💪 ${item.id}: TRAIN counts under this post`); }
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
