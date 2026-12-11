// Diagnosis (no usernames in the log): every comment on our posts, what the engine makes of it, and whether we already replied.
import { ig, USER } from '../bot/ig.js';
import { newState, applyComment } from '../engine/game.js';
import { loadState } from '../bot/state.mjs';
const real = loadState(); const st = newState();
const me = await ig(USER, { fields: 'id' });
const media = await ig(`${USER}/media`, { fields: 'id,media_type,comments_count', limit: 20 });
for (const m of media.data) {
  console.log(`media ${m.id.slice(-5)} ${m.media_type} comments=${m.comments_count}`);
  const cs = await ig(`${m.id}/comments`, { fields: 'id,text,timestamp,from,replies.limit(20){id,text,from}', limit: 50 });
  for (const c of cs.data || []) {
    const ours = (c.replies?.data || []).filter((r) => r.from?.id === me.id).length;
    const r = c.from?.id === me.id ? { type: 'own' } : applyComment(st, { id: c.id, username: 'u' + c.id.slice(-6), userId: c.from?.id || null, text: c.text || '', mediaId: m.id, timestamp: c.timestamp }, Date.now());
    console.log(`  ${c.id.slice(-6)} ${c.timestamp} from=${c.from ? 'yes' : 'NO'} seen=${real.seenComments.includes(c.id)} type=${r?.type || 'null'} ourReplies=${ours} text=${JSON.stringify((c.text || '').slice(0, 60))}`);
  }
}
