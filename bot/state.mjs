// data/state.json: the whole game (players, diaries, table, matchday). Only the bot loop writes it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newState, publicWorld } from '../engine/game.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'data', 'state.json');

export function loadState() {
  if (!fs.existsSync(FILE)) return newState();
  return JSON.parse(fs.readFileSync(FILE, 'utf8'));
}
export function saveState(state) {
  state.seenComments = state.seenComments.slice(-20000);
  fs.writeFileSync(FILE, JSON.stringify(state));
}
// public data for the web, written next to the site build (tools/build-site.sh copies data/world.json)
export function writeWorld(state, now = Date.now()) {
  fs.writeFileSync(path.join(ROOT, 'data', 'world.json'), JSON.stringify(publicWorld(state, now)));
}
