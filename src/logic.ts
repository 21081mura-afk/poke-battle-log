import type { Match, Turn } from './types';

// ターン終了時に場にいるポケモン
export function endActive(t: Turn, side: 'me' | 'opp') {
  const a = side === 'me' ? t.my : t.opp;
  if (a.kind === 'switch') return a.name;
  return side === 'me' ? t.myActive : t.oppActive;
}

export function faintedSets(turns: Turn[]) {
  const me = new Set<string>();
  const opp = new Set<string>();
  for (const t of turns) {
    if (t.faintMe) me.add(endActive(t, 'me'));
    if (t.faintOpp) opp.add(endActive(t, 'opp'));
  }
  return { me, opp };
}

// よく当たる相手（入力候補の並び順に使う）
export function frequentOpps(matches: Match[]) {
  const count = new Map<string, number>();
  for (const m of matches) for (const s of m.opp6) count.set(s, (count.get(s) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
}

// 想定が当たったかの自動判定（初手が当たり、見えた相手が全部予想に入っていれば当たり）
export function predictionHit(m: Match): boolean | undefined {
  if (!m.predLead && !m.predPicks.length) return undefined;
  const leadOk = !m.predLead || m.oppPicks[0] === m.predLead;
  const picksOk = !m.predPicks.length || m.oppPicks.every((s) => m.predPicks.includes(s));
  return leadOk && picksOk;
}

export type Quadrant = 'execution' | 'pickBuild' | 'read' | 'both';
export const QUADRANT_LABEL: Record<Quadrant, string> = {
  execution: '想定○・選出○ → 立ち回りか構築',
  pickBuild: '想定○・選出✕ → 選出の組み方',
  read: '想定✕・選出○ → 読み',
  both: '想定✕・選出✕ → 読みと選出',
};
export function quadrant(m: Match): Quadrant | undefined {
  const { predHit, pickGoodVsPred } = m.judge;
  if (predHit === undefined || pickGoodVsPred === undefined) return undefined;
  if (predHit) return pickGoodVsPred ? 'execution' : 'pickBuild';
  return pickGoodVsPred ? 'read' : 'both';
}

export const winRate = (ms: Match[]) => {
  const done = ms.filter((m) => m.result);
  if (!done.length) return null;
  const w = done.filter((m) => m.result === 'win').length;
  return { w, l: done.length - w, pct: Math.round((w / done.length) * 100) };
};
