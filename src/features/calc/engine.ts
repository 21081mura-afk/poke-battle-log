import { calculate, Generations, Move, Pokemon } from '@smogon/calc';
import type { Member, OppInfo, SpPreset } from '../../types';

// @smogon/calc（MIT）の第0世代 = ポケモンチャンピオンズの計算式を使う
const gen = Generations.get(0);
const gen9 = Generations.get(9);

// チャンピオンズのデータに未反映のポケモンは第9世代の種族値・タイプで代用する
function speciesOverrides(name: string) {
  if (gen.species.get(toId(name))) return undefined;
  const s = gen9.species.get(toId(name));
  return s ? { baseStats: s.baseStats, types: s.types, weightkg: s.weightkg } : undefined;
}
const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '') as never;
const SP: Record<SpPreset, number> = { none: 0, half: 16, max: 32 };

export interface CalcResult {
  minPct: number;
  maxPct: number;
  ko: string;
  desc: string;
}

function fromMember(m: Member) {
  return new Pokemon(gen, m.species, {
    item: m.item || undefined,
    ability: m.ability || undefined,
    nature: m.nature || 'Hardy',
    evs: m.sp,
    overrides: speciesOverrides(m.species),
  });
}

function fromOpp(o: OppInfo, role: 'atk' | 'def') {
  const v = SP[role === 'atk' ? o.atkPreset : o.defPreset];
  const evs = role === 'atk' ? { atk: v, spa: v } : { hp: v, def: v, spd: v };
  return new Pokemon(gen, o.species, {
    item: o.item || undefined,
    ability: o.ability || undefined,
    nature: 'Hardy',
    evs,
    overrides: speciesOverrides(o.species),
  });
}

export function runCalc(
  attackerSide: 'me' | 'opp',
  me: Member,
  opp: OppInfo,
  move: string,
): CalcResult | null {
  try {
    // チャンピオンズに未反映の技は第9世代のデータで代用する
    const fallback = gen.moves.get(toId(move)) ? undefined : gen9.moves.get(toId(move));
    if (!gen.moves.get(toId(move)) && !fallback) return null;
    const mv = new Move(gen, move, fallback ? { overrides: { ...fallback } as never } : undefined);
    if (mv.category === 'Status') return null;
    const atk = attackerSide === 'me' ? fromMember(me) : fromOpp(opp, 'atk');
    const def = attackerSide === 'me' ? fromOpp(opp, 'def') : fromMember(me);
    const r = calculate(gen, atk, def, mv);
    const [lo, hi] = r.range();
    const hp = def.maxHP();
    return {
      minPct: Math.round((lo / hp) * 1000) / 10,
      maxPct: Math.round((hi / hp) * 1000) / 10,
      ko: koJa(r.kochance().text) || (hi === 0 ? '効果なし' : ''),
      desc: r.desc(),
    };
  } catch {
    return null;
  }
}

// 指定した技の中で一番ダメージの大きいもの
export function bestMove(attackerSide: 'me' | 'opp', me: Member, opp: OppInfo, moves: string[]) {
  let best: { move: string; r: CalcResult } | null = null;
  for (const m of moves) {
    const r = runCalc(attackerSide, me, opp, m);
    if (r && (!best || r.maxPct > best.r.maxPct)) best = { move: m, r };
  }
  return best;
}

export function speedOf(m: Member) {
  try {
    return fromMember(m).stats.spe;
  } catch {
    return 0;
  }
}

// 確定数の表記を日本語にする（例: guaranteed 2HKO → 確定2発、43.4% chance to OHKO → 乱数1発(43.4%)）
export function koJa(t: string) {
  if (!t) return '';
  const extra = t.includes(' after ') ? '（補正込み）' : '';
  const n = (s: string) => (s === 'O' ? '1' : s);
  let m = t.match(/guaranteed (\d+|O)HKO/);
  if (m) return `確定${n(m[1])}発${extra}`;
  m = t.match(/([\d.]+)% chance to (\d+|O)HKO/);
  if (m) return `乱数${n(m[2])}発(${m[1]}%)${extra}`;
  m = t.match(/possible (\d+|O)HKO/);
  if (m) return `${n(m[1])}発の可能性あり`;
  return t;
}
