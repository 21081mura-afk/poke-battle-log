import { useState } from 'react';
import type { CalcFeature } from '../types';
import type { Member, SpPreset } from '../../types';
import { jaItem, jaMove, jaSpecies, itemList } from '../../names';
import { NamePicker } from '../../ui';
import { bestMove, runCalc } from './engine';

const PRESETS: { v: SpPreset; label: string }[] = [
  { v: 'none', label: '無振り' },
  { v: 'half', label: '半分' },
  { v: 'max', label: '極振り' },
];

function Bar({ min, max }: { min: number; max: number }) {
  const c = (v: number) => Math.min(100, v);
  return (
    <div className="dmgbar">
      <div className="dmgbar-max" style={{ width: `${c(max)}%` }} />
      <div className="dmgbar-min" style={{ width: `${c(min)}%` }} />
    </div>
  );
}

const fmt = (r: { minPct: number; maxPct: number; ko: string }) =>
  `${r.minPct}〜${r.maxPct}%${r.ko ? `・${r.ko}` : ''}`;

const TurnCalcPanel: CalcFeature['TurnCalcPanel'] = ({
  attackerSide,
  move,
  me,
  opp,
  onOppChange,
  onClose,
}) => {
  const r = runCalc(attackerSide, me, opp, move);
  // 長押しを離したときのタップで即閉じないよう、開いた直後の背景タップは無視する
  const [openedAt] = useState(() => Date.now());
  const presetKey = attackerSide === 'me' ? 'defPreset' : 'atkPreset';
  return (
    <div className="calc-panel" onClick={() => Date.now() - openedAt > 500 && onClose()}>
      <div className="calc-card" onClick={(e) => e.stopPropagation()}>
        <div className="calc-title">
          {attackerSide === 'me'
            ? `${jaSpecies(me.species)} の ${jaMove(move)} → ${jaSpecies(opp.species)}`
            : `${jaSpecies(opp.species)} の ${jaMove(move)} → ${jaSpecies(me.species)}`}
        </div>
        {r ? (
          <>
            <div className="calc-big">{fmt(r)}</div>
            <Bar min={r.minPct} max={r.maxPct} />
          </>
        ) : (
          <div className="muted">変化技か、計算できない組み合わせです</div>
        )}
        <div className="calc-row">
          <span className="muted">相手の{attackerSide === 'me' ? '耐久' : '火力'}</span>
          <div className="seg">
            {PRESETS.map((p) => (
              <button
                key={p.v}
                className={opp[presetKey] === p.v ? 'on' : ''}
                onClick={() => onOppChange({ ...opp, [presetKey]: p.v })}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="calc-row">
          <span className="muted">相手の持ち物</span>
          <NamePicker
            list={itemList}
            value={opp.item}
            display={jaItem}
            placeholder="なし"
            onChange={(item) => onOppChange({ ...opp, item })}
          />
        </div>
        {r && <div className="calc-desc">{r.desc}</div>}
        <button className="btn wide" onClick={onClose}>
          閉じる
        </button>
      </div>
    </div>
  );
};

const MatchupTable: CalcFeature['MatchupTable'] = ({ picks, opps }) => (
  <div className="matchup">
    <div className="muted small">
      自分の最大打点（上）と、判明している相手の技での最大被ダメ（下）。相手は設定した想定で計算。
    </div>
    <table>
      <thead>
        <tr>
          <th />
          {opps.map((o) => (
            <th key={o.species}>{jaSpecies(o.species)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {picks.map((p) => (
          <tr key={p.species}>
            <th>{jaSpecies(p.species)}</th>
            {opps.map((o) => {
              const give = bestMove('me', p, o, p.moves);
              const take = bestMove('opp', p, o, o.moves);
              return (
                <td key={o.species}>
                  <div className="give">{give ? `${give.r.maxPct}%` : '-'}</div>
                  <div className="take">{take ? `${take.r.maxPct}%` : '?'}</div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const BranchCalc: CalcFeature['BranchCalc'] = ({ me, opp, move }) => {
  const r = runCalc('me', me, opp, move);
  if (!r) return null;
  return (
    <div className="branch-calc">
      ダメ計：{jaMove(move)} → {jaSpecies(opp.species)}　{fmt(r)}
      <Bar min={r.minPct} max={r.maxPct} />
    </div>
  );
};

const WeakOppHints: CalcFeature['WeakOppHints'] = ({ team, opps, matches }) => {
  if (!opps.length || !team.length) return null;
  const done = matches.filter((m) => m.status === 'done');
  return (
    <ul className="hints">
      {opps.map((o) => {
        let best: { who: Member; move: string; pct: number; ko: string } | null = null;
        for (const t of team) {
          const b = bestMove('me', t, o, t.moves);
          if (b && (!best || b.r.maxPct > best.pct))
            best = { who: t, move: b.move, pct: b.r.maxPct, ko: b.r.ko };
        }
        const n = done.filter((m) => m.opp6.includes(o.species)).length;
        return (
          <li key={o.species}>
            <b>{jaSpecies(o.species)}</b>（{n}戦）：最大打点は{' '}
            {best ? `${jaSpecies(best.who.species)}の${jaMove(best.move)} ${best.pct}% ${best.ko}` : 'なし'}
          </li>
        );
      })}
    </ul>
  );
};

export const calc: CalcFeature = { TurnCalcPanel, MatchupTable, BranchCalc, WeakOppHints };
