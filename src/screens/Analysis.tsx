import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getOpp, settings } from '../db';
import { calcFeature } from '../features';
import { jaSpecies } from '../names';
import { Section, Seg, Sprite } from '../ui';
import { QUADRANT_LABEL, quadrant, winRate, type Quadrant } from '../logic';
import type { Match, OppInfo } from '../types';

type Period = 'all' | 'last20' | 'month';

export function AnalysisScreen() {
  const all = useLiveQuery(() => db.matches.where('status').equals('done').sortBy('date'), []);
  const teams = useLiveQuery(() => db.teams.toArray(), []);
  const [period, setPeriod] = useState<Period>('all');
  const [group, setGroup] = useState<string>('all'); // all | g:<groupId> | t:<teamId>

  if (!all || !teams) return null;
  let ms = all;
  if (group.startsWith('g:')) ms = ms.filter((m) => m.groupId === Number(group.slice(2)));
  if (group.startsWith('t:')) ms = ms.filter((m) => m.teamId === Number(group.slice(2)));
  if (period === 'last20') ms = ms.slice(-20);
  if (period === 'month') ms = ms.filter((m) => m.date > Date.now() - 30 * 864e5);

  const wr = winRate(ms);
  const groups = [...new Map(teams.map((t) => [t.groupId, t])).values()];

  // 相手ポケモン別
  const byOpp = new Map<string, Match[]>();
  for (const m of ms) for (const s of m.opp6) byOpp.set(s, [...(byOpp.get(s) ?? []), m]);
  const tough = [...byOpp.entries()]
    .filter(([, l]) => l.length >= 3)
    .map(([s, l]) => ({ s, n: l.length, wr: winRate(l)!, picked: l.filter((m) => m.oppPicks.includes(s)).length, lead: l.filter((m) => m.oppPicks[0] === s).length }))
    .sort((a, b) => a.wr.pct - b.wr.pct)
    .slice(0, 5);

  // 選出パターン別（初手込み）
  const byPick = new Map<string, Match[]>();
  for (const m of ms) {
    const k = m.myPicks.join('|');
    byPick.set(k, [...(byPick.get(k) ?? []), m]);
  }
  const picks = [...byPick.entries()]
    .map(([k, l]) => ({ k, n: l.length, wr: winRate(l)! }))
    .sort((a, b) => b.wr.pct - a.wr.pct || b.n - a.n)
    .slice(0, 3);

  // 敗因タグ
  const tagCount = new Map<string, number>();
  for (const m of ms.filter((x) => x.result === 'lose')) for (const t of m.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
  const tags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]);

  // 想定×選出の4分類（負け試合）
  const quad = new Map<Quadrant, number>();
  for (const m of ms.filter((x) => x.result === 'lose')) {
    const q = quadrant(m);
    if (q) quad.set(q, (quad.get(q) ?? 0) + 1);
  }
  const predJudged = ms.filter((m) => m.judge.predHit !== undefined);
  const predPct = predJudged.length ? Math.round((predJudged.filter((m) => m.judge.predHit).length / predJudged.length) * 100) : null;

  const rates = ms.filter((m) => m.myRate).map((m) => m.myRate!);

  return (
    <div className="screen">
      <div className="row wrap">
        <select value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="all">全構築</option>
          {groups.map((g) => (
            <option key={g.groupId} value={`g:${g.groupId}`}>
              {g.name || '（名前なし）'}（全バージョン）
            </option>
          ))}
          {teams.map((t) => (
            <option key={t.id} value={`t:${t.id}`}>
              {t.name || '（名前なし）'} v{t.version}のみ
            </option>
          ))}
        </select>
        <Seg
          options={[{ v: 'all', label: '全期間' }, { v: 'month', label: '30日' }, { v: 'last20', label: '直近20戦' }] as { v: Period; label: string }[]}
          value={period}
          onChange={(v) => setPeriod(v ?? 'all')}
        />
      </div>

      <div className="stat-hero">
        <div className="big">{wr ? `${wr.pct}%` : '-'}</div>
        <div className="muted">{wr ? `${wr.w}勝${wr.l}敗` : '記録なし'}</div>
        {rates.length > 0 && <RateLine rates={rates} />}
      </div>

      <Section title="負けの分類（想定 × 選出）">
        {(Object.keys(QUADRANT_LABEL) as Quadrant[]).map((q) => (
          <div key={q} className="row between">
            <span>{QUADRANT_LABEL[q]}</span>
            <b>{quad.get(q) ?? 0}</b>
          </div>
        ))}
        <div className="muted small">想定の的中率：{predPct === null ? '-' : `${predPct}%（${predJudged.length}戦）`}</div>
      </Section>

      <Section title="苦手な相手 TOP5（3戦以上）">
        {tough.map((t) => (
          <div key={t.s} className="row between">
            <span className="row">
              <Sprite species={t.s} size={0.5} />
              {jaSpecies(t.s)}
            </span>
            <span className="small">
              {t.wr.pct}%（{t.n}戦）選出{Math.round((t.picked / t.n) * 100)}%・初手{Math.round((t.lead / t.n) * 100)}%
            </span>
          </div>
        ))}
        {tough.length === 0 && <div className="muted small">まだデータが足りません</div>}
        {calcFeature && settings.calcEnabled && tough.length > 0 && <WeakHints species={tough.map((t) => t.s)} ms={ms} />}
      </Section>

      <Section title="勝てている選出 TOP3">
        {picks.map((p) => (
          <div key={p.k} className="row between">
            <span>{p.k.split('|').map(jaSpecies).join('・')}</span>
            <span className="small">
              {p.wr.pct}%（{p.n}戦）
            </span>
          </div>
        ))}
      </Section>

      <Section title="敗因タグ">
        {tags.map(([t, n]) => (
          <div key={t} className="row between">
            <span>{t}</span>
            <b>{n}</b>
          </div>
        ))}
        {tags.length === 0 && <div className="muted small">まだありません</div>}
      </Section>
    </div>
  );
}

function WeakHints({ species, ms }: { species: string[]; ms: Match[] }) {
  const [opps, setOpps] = useState<OppInfo[]>([]);
  const team = useLiveQuery(async () => {
    const last = ms[ms.length - 1];
    return last ? db.teams.get(last.teamId) : undefined;
  }, [ms]);
  useEffect(() => {
    Promise.all(species.map(getOpp)).then(setOpps);
  }, [species.join()]); // eslint-disable-line
  if (!calcFeature || !team) return null;
  return (
    <>
      <div className="muted small">ダメ計：直近の構築での最大打点</div>
      <calcFeature.WeakOppHints team={team.members.filter((m) => m.species)} opps={opps} matches={ms} />
    </>
  );
}

function RateLine({ rates }: { rates: number[] }) {
  const w = 300;
  const h = 60;
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const span = max - min || 1;
  const pts = rates.map((r, i) => `${(i / Math.max(1, rates.length - 1)) * w},${h - ((r - min) / span) * h}`).join(' ');
  return (
    <div className="rate">
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none">
        <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="row between muted small">
        <span>レート {rates[0]}</span>
        <span>{rates[rates.length - 1]}</span>
      </div>
    </div>
  );
}
