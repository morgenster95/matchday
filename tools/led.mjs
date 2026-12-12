// Pending LED board messages from patrons: node tools/led.mjs  (reads data/state.json). Approve with a command in data/commands.json:
//   { "id": "ok-<handle>-<n>", "cmd": "msgOk", "handle": "<handle>" }   and reject with "ok": false
import fs from 'node:fs';
const s = JSON.parse(fs.readFileSync(new URL('../data/state.json', import.meta.url)));
const rows = Object.values(s.players).filter((p) => p.perks?.msg);
if (!rows.length) console.log('No messages.');
for (const p of rows) console.log(`${p.perks.msgOk ? 'LIVE   ' : 'PENDING'} @${p.handle} (${p.patron || 'no patron'}): ${p.perks.msg}`);
