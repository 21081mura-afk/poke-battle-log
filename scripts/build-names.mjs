// 名前の対応表（日本語名 ↔ 英語名 ↔ 画像ID）を作るスクリプト。
// チャンピオンズに登場するポケモン・技・持ち物・特性・性格の「名前だけ」を出力する。
// 種族値や覚える技などのマスターデータは含めない（自分で整理する前提）。
//
// 使い方: node scripts/build-names.mjs [PokeAPIのCSVを置いたフォルダ]
// フォルダを省略すると raw.githubusercontent.com から取得する。
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const calc = require('@smogon/calc');

const BASE = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const localDir = process.argv[2];

async function csv(name) {
  let text;
  const p = localDir && `${localDir}/${name}.csv`;
  if (p && existsSync(p)) text = readFileSync(p, 'utf8');
  else text = await (await fetch(BASE + name + '.csv')).text();
  const [head, ...rows] = text.trim().split(/\r?\n/);
  const keys = head.split(',');
  return rows.map((r) => {
    const cols = r.split(',');
    return Object.fromEntries(keys.map((k, i) => [k, cols[i]]));
  });
}

const toID = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const JA = '1'; // ja-Hrkt（かな）
const JA_KANJI = '11';
const EN = '9';

function table(rows, idKey) {
  const en = new Map();
  const ja = new Map();
  for (const r of rows) {
    if (r.local_language_id === EN) en.set(r[idKey], r.name);
    if (r.local_language_id === JA) ja.set(r[idKey], r.name);
    if (r.local_language_id === JA_KANJI && !ja.has(r[idKey])) ja.set(r[idKey], r.name);
  }
  const byEnId = new Map();
  for (const [id, name] of en) if (ja.has(id)) byEnId.set(toID(name), ja.get(id));
  return byEnId;
}

const gen = calc.Generations.get(0); // 0 = Pokémon Champions
const gen9 = calc.Generations.get(9); // データ未反映の新ポケモン用に第9世代の一覧も足す
// チャンピオンズ版を先に、足りない分を第9世代から補う
function union(a, b) {
  const seen = new Set();
  const out = [];
  for (const x of [...a, ...b]) {
    if (seen.has(x.name)) continue;
    seen.add(x.name);
    out.push(x);
  }
  return out;
}

const speciesJa = table(await csv('pokemon_species_names'), 'pokemon_species_id');
const movesJa = table(await csv('move_names'), 'move_id');
const itemsJa = table(await csv('item_names'), 'item_id');
const abilitiesJa = table(await csv('ability_names'), 'ability_id');
const naturesJa = table(await csv('nature_names'), 'nature_id');

const REGION = { Alola: 'アローラ', Galar: 'ガラル', Hisui: 'ヒスイ', Paldea: 'パルデア' };
const ROTOM = { Wash: 'ウォッシュ', Heat: 'ヒート', Frost: 'フロスト', Fan: 'スピン', Mow: 'カット' };

// 英語名を「元の種族名」と「フォルム」に分ける（Kommo-o のような名前も考慮）
const baseIds = new Set(speciesJa.keys());
function splitName(name) {
  const parts = name.split('-');
  for (let i = parts.length; i > 0; i--) {
    const base = parts.slice(0, i).join('-');
    if (baseIds.has(toID(base))) return { base, forme: parts.slice(i).join('-') };
  }
  return { base: name, forme: '' };
}

function speciesJaName(name) {
  const { base, forme } = splitName(name);
  const b = speciesJa.get(toID(base)) ?? base;
  if (!forme) return b;
  const m = forme.match(/^Mega(?:-(.+))?$/);
  if (m) return `メガ${b}${m[1] ? m[1] : ''}`;
  const head = forme.split('-')[0];
  if (REGION[head]) {
    const rest = forme.split('-').slice(1).join('-');
    return `${REGION[head]}${b}${rest ? `(${rest})` : ''}`;
  }
  if (base === 'Rotom' && ROTOM[forme]) return `${ROTOM[forme]}${b}`;
  return `${b}(${forme})`;
}

function spriteId(name) {
  const { base, forme } = splitName(name);
  return forme ? `${toID(base)}-${toID(forme)}` : toID(base);
}

const species = union(gen.species, gen9.species).map((s) => ({
  en: s.name,
  ja: speciesJaName(s.name),
  sprite: spriteId(s.name),
  baseSprite: toID(splitName(s.name).base),
}));
const named = (list, map) =>
  [...list].map((x) => ({ en: x.name, ja: map.get(toID(x.name)) ?? x.name }));

const out = {
  note: 'チャンピオンズ登場分の名前対応表のみ。出典: PokeAPI（日本語名）、@smogon/calc（登場リスト）',
  species,
  // 技は色分け用にタイプだけ持つ
  moves: union(gen.moves, gen9.moves)
    .map((x) => ({ en: x.name, ja: movesJa.get(toID(x.name)) ?? x.name, type: x.type }))
    .filter((m) => m.en !== '(No Move)'),
  items: named(union(gen.items, gen9.items), itemsJa),
  abilities: named(union(gen.abilities, gen9.abilities), abilitiesJa).filter((a) => a.en !== '(No Ability)'),
  natures: named(gen.natures, naturesJa),
};
writeFileSync(new URL('../src/data/names.json', import.meta.url), JSON.stringify(out));
const miss = (l) => l.filter((x) => x.ja === x.en).map((x) => x.en).slice(0, 40);
console.log('species', species.length, 'moves', out.moves.length, 'items', out.items.length);
console.log('日本語名なし:', [...miss(out.moves), ...miss(out.items), ...miss(out.abilities)].join(', '));
