// Which nation does a comment mention? Names, aliases, demonyms, flags; small typos are forgiven.
// Three-letter codes are NOT matched (can, den, nor, mar, sen, por are ordinary words).
import { NATIONS } from '../sim/match.js';
import { EXTRA } from '../sim/countries.js';

export const ALIASES = {
  BRA: ['brazil', 'brasil', 'brazilian', 'brasileiro'],
  CZE: ['czechia', 'czech republic', 'czech', 'cesko', 'ceska republika', 'cechy'],
  ENG: ['england', 'english', 'inglaterra'],
  USA: ['usa', 'u.s.a', 'united states', 'united states of america', 'america', 'american', 'usmnt'],
  ARG: ['argentina', 'argentine', 'argentinian', 'albiceleste'],
  NED: ['netherlands', 'the netherlands', 'holland', 'nederland', 'dutch', 'oranje'],
  GER: ['germany', 'deutschland', 'german', 'alemania'],
  ITA: ['italy', 'italia', 'italian', 'forza azzurri'],
  MEX: ['mexico', 'mexican', 'el tri'],
  POL: ['poland', 'polska', 'polish'],
  JPN: ['japan', 'nippon', 'nihon', 'japanese'],
  NGA: ['nigeria', 'naija', 'nigerian', 'super eagles'],
  ESP: ['spain', 'espana', 'spanish'],
  FRA: ['france', 'french', 'allez les bleus'],
  POR: ['portugal', 'portuguese'],
  BEL: ['belgium', 'belgique', 'belgie', 'belgian'],
  CRO: ['croatia', 'hrvatska', 'croatian'],
  URU: ['uruguay', 'uruguayan'],
  COL: ['colombia', 'colombian'],
  KOR: ['south korea', 'korea', 'korean', 'republic of korea'],
  MAR: ['morocco', 'maroc', 'moroccan'],
  SEN: ['senegal', 'senegalese'],
  AUS: ['australia', 'aussie', 'australian', 'socceroos'],
  CAN: ['canada', 'canadian'],
  SUI: ['switzerland', 'suisse', 'schweiz', 'svizzera', 'swiss'],
  DEN: ['denmark', 'danmark', 'danish'],
  SWE: ['sweden', 'sverige', 'swedish'],
  NOR: ['norway', 'norge', 'norwegian'],
  AUT: ['austria', 'osterreich', 'austrian'],
  IRL: ['ireland', 'eire', 'irish', 'republic of ireland'],
  SCO: ['scotland', 'scottish', 'alba'],
  TUR: ['turkey', 'turkiye', 'turkish'],
  SVK: ['slovakia', 'slovensko', 'slovak', 'slovakian'],
  IDN: ['indonesia', 'indonesian', 'indo'],
  NEP: ['nepal', 'nepali', 'nepalese'],
  HUN: ['hungary', 'magyarorszag', 'hungarian', 'magyar'],
  UKR: ['ukraine', 'ukrainian', 'ukraina'],
  IND: ['india', 'indian', 'bharat'],
  EGY: ['egypt', 'egyptian', 'misr'],
  GHA: ['ghana', 'ghanaian', 'black stars'],
};
for (const e of EXTRA) ALIASES[e.code] = e.aliases;
// words that contain an alias but mean something else
const BLOCK = ['new england', 'south america', 'latin america', 'central america', 'north america', 'americano', 'french fries', 'polish my'];

// flags: regional indicator pairs (ISO 3166 alpha-2), England and Scotland are tag sequences
const ISO2 = { BR: 'BRA', CZ: 'CZE', US: 'USA', AR: 'ARG', NL: 'NED', DE: 'GER', IT: 'ITA', MX: 'MEX', PL: 'POL', JP: 'JPN', NG: 'NGA', ES: 'ESP', FR: 'FRA',
  PT: 'POR', BE: 'BEL', HR: 'CRO', UY: 'URU', CO: 'COL', KR: 'KOR', MA: 'MAR', SN: 'SEN', AU: 'AUS', CA: 'CAN', CH: 'SUI', DK: 'DEN', SE: 'SWE',
  NO: 'NOR', AT: 'AUT', IE: 'IRL', TR: 'TUR', GB: 'ENG', SK: 'SVK', ID: 'IDN', NP: 'NEP', HU: 'HUN', UA: 'UKR', IN: 'IND', EG: 'EGY', GH: 'GHA' };
for (const e of EXTRA) if (!['NIR', 'WAL'].includes(e.code)) ISO2[e.iso] = e.code;
const TAGFLAG = { gbeng: 'ENG', gbsct: 'SCO', gbwls: 'WAL' };

export function flagsIn(text) {
  const found = [], other = [];
  const cps = [...text].map((c) => c.codePointAt(0));
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i];
    if (c === 0x1f3f4) { // black flag + tag letters + cancel tag
      let tag = '', j = i + 1;
      while (j < cps.length && cps[j] >= 0xe0061 && cps[j] <= 0xe007a) tag += String.fromCharCode(cps[j++] - 0xe0000);
      if (tag) { (TAGFLAG[tag] ? found : other).push(TAGFLAG[tag] || tag); i = j; }
      continue;
    }
    if (c >= 0x1f1e6 && c <= 0x1f1ff && cps[i + 1] >= 0x1f1e6 && cps[i + 1] <= 0x1f1ff) {
      const iso = String.fromCharCode(c - 0x1f1e6 + 65, cps[i + 1] - 0x1f1e6 + 65);
      if (ISO2[iso]) found.push(ISO2[iso]); else other.push(iso);
      i++;
    }
  }
  return { found, other };
}

export const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ı/g, 'i');

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// returns { nations: [codes, unique, in order of mention], unknownFlags: [iso2] }
export function nationsIn(text) {
  const { found, other } = flagsIn(text);
  let t = ` ${norm(text).replace(/@[\w.]+/g, ' ').replace(/[^a-z.\s]/g, ' ').replace(/\s+/g, ' ')} `;
  for (const b of BLOCK) t = t.split(` ${b} `).join(' ').split(` ${b}`).join(' ');
  const hits = [];
  const all = Object.entries(ALIASES).flatMap(([code, list]) => list.map((a) => [code, a])).sort((x, y) => y[1].length - x[1].length);
  for (const [code, a] of all) {
    const k = t.indexOf(` ${a} `);
    if (k >= 0) { hits.push([k, code]); t = t.slice(0, k) + ' ' + '_'.repeat(a.length) + ' ' + t.slice(k + a.length + 2); }
  }
  // typos: single words of 6+ letters one edit away from a one-word alias ("brazl", "germnay" is two edits: not matched)
  t.split(' ').forEach((w, i) => {
    if (w.length < 6 || w.includes('_')) return;
    for (const [code, a] of all) if (!a.includes(' ') && a.length >= 6 && lev(w, a) === 1) { hits.push([t.indexOf(w), code]); break; }
  });
  const order = [...found.map((c) => [-1, c]), ...hits.sort((x, y) => x[0] - y[0])].map(([, c]) => c);
  return { nations: [...new Set(order)], unknownFlags: other.filter((x) => x.length === 2) };
}

const POSW = { GK: ['goalkeeper', 'keeper', 'goalie', 'gk', 'goalkeeping'], DEF: ['defender', 'defence', 'defense', 'centre back', 'center back', 'cb', 'fullback', 'full back', 'def'],
  MID: ['midfielder', 'midfield', 'mid', 'playmaker', 'cm', 'cam'], FWD: ['striker', 'forward', 'attacker', 'winger', 'fwd', 'st', 'number 9', 'no 9', 'cf'] };
export function positionIn(text) {
  const t = ` ${norm(text).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ')} `;
  for (const [p, list] of Object.entries(POSW)) if (list.some((w) => t.includes(` ${w} `))) return p;
  return null;
}

export const hasWord = (text, word) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`, 'i').test(norm(text));
export const nationName = (c) => NATIONS[c].name;
