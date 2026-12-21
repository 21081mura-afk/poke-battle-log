import data from './data/names.json';

// 名前の対応表（日本語 ↔ 英語）。マスターデータ（種族値・覚える技）は持たない。
export interface NameEntry {
  en: string;
  ja: string;
}
export interface SpeciesEntry extends NameEntry {
  sprite: string;
  baseSprite: string;
}

export const speciesList: SpeciesEntry[] = data.species;
export const moveList: (NameEntry & { type?: string })[] = data.moves;
const moveType = new Map(moveList.map((m) => [m.en, m.type]));
// 技のタイプ（色分け用）。CSSの .t-Fire などに対応
export const typeClass = (move: string) => (moveType.get(move) ? `t-${moveType.get(move)}` : '');
export const itemList: NameEntry[] = data.items;
export const abilityList: NameEntry[] = data.abilities;
export const natureList: NameEntry[] = data.natures;

const mapOf = (l: NameEntry[]) => new Map(l.map((x) => [x.en, x.ja]));
const speciesMap = new Map(speciesList.map((s) => [s.en, s]));
const moveMap = mapOf(moveList);
const itemMap = mapOf(itemList);
const abilityMap = mapOf(abilityList);
const natureMap = mapOf(natureList);

export const jaSpecies = (en: string) => speciesMap.get(en)?.ja ?? en;
export const jaMove = (en: string) => moveMap.get(en) ?? en;
export const jaItem = (en: string) => itemMap.get(en) ?? en;
export const jaAbility = (en: string) => abilityMap.get(en) ?? en;
// 性格の上昇・下降（A=攻撃 B=防御 C=特攻 D=特防 S=素早さ）
const NATURE_MOD: Record<string, [string, string]> = {
  Lonely: ['A', 'B'], Brave: ['A', 'S'], Adamant: ['A', 'C'], Naughty: ['A', 'D'],
  Bold: ['B', 'A'], Relaxed: ['B', 'S'], Impish: ['B', 'C'], Lax: ['B', 'D'],
  Timid: ['S', 'A'], Hasty: ['S', 'B'], Jolly: ['S', 'C'], Naive: ['S', 'D'],
  Modest: ['C', 'A'], Mild: ['C', 'B'], Quiet: ['C', 'S'], Rash: ['C', 'D'],
  Calm: ['D', 'A'], Gentle: ['D', 'B'], Sassy: ['D', 'S'], Careful: ['D', 'C'],
};
export const jaNature = (en: string) => {
  const name = natureMap.get(en) ?? en;
  const mod = NATURE_MOD[en];
  return mod ? `${name}（${mod[0]}↑${mod[1]}↓）` : `${name}（補正なし）`;
};
export const speciesEntry = (en: string) => speciesMap.get(en);

// ひらがな・カタカナを区別せずに検索する
const kata = (s: string) =>
  s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)).toLowerCase();

export function search<T extends NameEntry>(list: T[], q: string, limit = 30): T[] {
  const k = kata(q.trim());
  if (!k) return [];
  const starts: T[] = [];
  const contains: T[] = [];
  for (const x of list) {
    const ja = kata(x.ja);
    const en = x.en.toLowerCase();
    if (ja.startsWith(k) || en.startsWith(k)) starts.push(x);
    else if (ja.includes(k) || en.includes(k)) contains.push(x);
  }
  return [...starts, ...contains].slice(0, limit);
}

export const spriteUrl = (sprite: string) =>
  `https://play.pokemonshowdown.com/sprites/gen5/${sprite}.png`;
