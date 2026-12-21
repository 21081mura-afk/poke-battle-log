import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getOpp, settings } from '../db';
import { calcFeature } from '../features';
import { jaMove, jaSpecies, speciesList, typeClass } from '../names';
import { IconRow, NamePicker, Section, Seg, Sprite } from '../ui';
import { actionLabel, TurnLog } from './Record';
import { QUADRANT_LABEL, quadrant } from '../logic';
import type { Action, Match, OppInfo, Team, Turn } from '../types';

export function HistoryScreen() {
  const matches = useLiveQuery(() => db.matches.where('status').equals('done').reverse().sortBy('date'), []);
  const [opp, setOpp] = useState('');
  const [res, setRes] = useState<'win' | 'lose'>();
  const [open, setOpen] = useState<number | null>(null);

  if (open !== null) return <MatchDetail id={open} onBack={() => setOpen(null)} />;
  const list = (matches ?? []).filter((m) => (!opp || m.opp6.includes(opp)) && (!res || m.result === res));

  return (
    <div className="screen">
      <div className="row">
        <NamePicker list={speciesList} value={opp} display={jaSpecies} placeholder="相手ポケモンで絞り込み" onChange={setOpp} />
        <Seg
          options={[{ v: 'win', label: '勝' }, { v: 'lose', label: '負' }] as { v: 'win' | 'lose'; label: string }[]}
          value={res}
          onChange={setRes}
        />
      </div>
      {list.map((m) => (
        <div key={m.id} className={`card match ${m.result}`} onClick={() => setOpen(m.id!)}>
          <div className="row between">
            <span className="muted small">
              {new Date(m.date).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              {m.myRate ? `　${m.myRate}` : ''}
              {m.oppRate ? ` vs ${m.oppRate}` : ''}
            </span>
            <b>{m.result === 'win' ? '勝ち' : '負け'}</b>
          </div>
          <div className="icon-row tight">
            {m.opp6.map((s) => (
              <span key={s} className={m.oppPicks.includes(s) ? '' : 'dim'}>
                <Sprite species={s} size={0.5} />
              </span>
            ))}
          </div>
          <div className="muted small">
            選出：{m.myPicks.map(jaSpecies).join('・')}
            {m.tags.length ? `　#${m.tags.join(' #')}` : ''}
          </div>
        </div>
      ))}
      {list.length === 0 && <div className="muted pad">記録がありません</div>}
    </div>
  );
}

function MatchDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const m = useLiveQuery(() => db.matches.get(id), [id]);
  const team = useLiveQuery(async () => (m ? db.teams.get(m.teamId) : undefined), [m?.teamId]) as Team | undefined;
  const [branchTurn, setBranchTurn] = useState<Turn | null>(null);
  if (!m) return null;
  const q = quadrant(m);
  const calcOn = !!calcFeature && settings.calcEnabled;

  return (
    <div className="screen">
      <div className="row between">
        <button onClick={onBack}>← 戻る</button>
        <button
          className="danger-text"
          onClick={async () => {
            if (confirm('この記録を削除しますか？')) {
              await db.matches.delete(id);
              onBack();
            }
          }}
        >
          削除
        </button>
      </div>
      <div className={`card match ${m.result}`}>
        <b>{m.result === 'win' ? '勝ち' : '負け'}</b>　{team?.name} v{team?.version}
        <div className="muted small">
          想定：初手 {m.predLead ? jaSpecies(m.predLead) : '-'}／選出 {m.predPicks.map(jaSpecies).join('・') || '-'}
        </div>
        <div className="muted small">実際：{m.oppPicks.map(jaSpecies).join('・') || '-'}</div>
        {q && <div className="small">分類：{QUADRANT_LABEL[q]}</div>}
        {m.memo && <div className="small">{m.memo}</div>}
      </div>

      <Section title="ターンの流れ（タップで分岐ターンに印）">
        <TurnLog turns={m.turns} onTap={setBranchTurn} />
        {m.turns.length === 0 && <div className="muted small">ターン記録なし</div>}
      </Section>
      {m.turns
        .filter((t) => t.branch)
        .map((t) => (
          <div key={t.n} className="card branch-card" onClick={() => setBranchTurn(t)}>
            <b>{t.n}ターン目</b>：実際 {actionLabel(t.my)} → 別案 {t.branch?.alt ? actionLabel(t.branch.alt) : '-'}
            <div className="small">{t.branch?.note}</div>
          </div>
        ))}

      <WhatIfBox match={m} team={team} calcOn={calcOn} />

      {branchTurn && team && (
        <BranchEditor match={m} team={team} turn={branchTurn} calcOn={calcOn} onClose={() => setBranchTurn(null)} />
      )}
    </div>
  );
}

function BranchEditor({
  match,
  team,
  turn,
  calcOn,
  onClose,
}: {
  match: Match;
  team: Team;
  turn: Turn;
  calcOn: boolean;
  onClose: () => void;
}) {
  const [alt, setAlt] = useState<Action | undefined>(turn.branch?.alt);
  const [note, setNote] = useState(turn.branch?.note ?? '');
  const [opp, setOpp] = useState<OppInfo | null>(null);
  useEffect(() => {
    getOpp(turn.oppActive).then(setOpp);
  }, [turn.oppActive]);
  const me = team.members.find((x) => x.species === turn.myActive);
  const save = async (remove = false) => {
    const turns = match.turns.map((t) => (t.n === turn.n ? { ...t, branch: remove ? undefined : { alt, note } } : t));
    await db.matches.update(match.id!, { turns });
    onClose();
  };
  const bench = match.myPicks.filter((s) => s !== turn.myActive);
  return (
    <div className="modal">
      <div className="modal-head">
        <b>{turn.n}ターン目の別の行動</b>
        <button onClick={onClose}>閉じる</button>
      </div>
      <div className="pad">
        <div className="small">
          実際：{jaSpecies(turn.myActive)} {actionLabel(turn.my)} ／ 相手 {jaSpecies(turn.oppActive)} {actionLabel(turn.opp)}
        </div>
        <div className="act-grid">
          {(me?.moves ?? []).filter(Boolean).map((mv) => (
            <button key={mv} className={`act typed ${typeClass(mv)} ${alt?.kind === 'move' && alt.name === mv ? 'on' : ''}`} onClick={() => setAlt({ kind: 'move', name: mv })}>
              {jaMove(mv)}
            </button>
          ))}
          {bench.map((s) => (
            <button key={s} className={`act switch ${alt?.kind === 'switch' && alt.name === s ? 'on' : ''}`} onClick={() => setAlt({ kind: 'switch', name: s })}>
              → {jaSpecies(s)}
            </button>
          ))}
        </div>
        {calcOn && calcFeature && me && opp && alt?.kind === 'move' && (
          <calcFeature.BranchCalc me={me} opp={opp} move={alt.name} />
        )}
        <textarea rows={4} placeholder="なぜこの行動が良かったと思うか（自分の考え）" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn primary wide" onClick={() => save()}>
          分岐ターンとして保存
        </button>
        {turn.branch && (
          <button className="btn wide" onClick={() => save(true)}>
            印を外す
          </button>
        )}
      </div>
    </div>
  );
}

function WhatIfBox({ match, team, calcOn }: { match: Match; team?: Team; calcOn: boolean }) {
  const [picks, setPicks] = useState<string[]>([]);
  const [est, setEst] = useState(50);
  const [reason, setReason] = useState('');
  const [opps, setOpps] = useState<OppInfo[]>([]);
  useEffect(() => {
    Promise.all(match.opp6.map(getOpp)).then(setOpps);
  }, [match.opp6]);
  if (!team) return null;
  const toggle = (v: string) =>
    setPicks(picks.includes(v) ? picks.filter((x) => x !== v) : picks.length < 3 ? [...picks, v] : picks);
  const add = async () => {
    await db.matches.update(match.id!, {
      whatIfs: [...match.whatIfs, { picks, myEstimate: est, reason, createdAt: Date.now() }],
    });
    setPicks([]);
    setReason('');
  };
  const members = (ps: string[]) => ps.map((s) => team.members.find((x) => x.species === s)!).filter(Boolean);

  return (
    <Section title="もしも検討（別の選出なら）">
      {match.whatIfs.map((w, i) => (
        <div key={i} className="card">
          <div>
            {w.picks.map(jaSpecies).join('・')}　<b>自分の予想 {w.myEstimate}%</b>
          </div>
          <div className="small">{w.reason}</div>
          {calcOn && calcFeature && <calcFeature.MatchupTable picks={members(w.picks)} opps={opps} />}
        </div>
      ))}
      <div className="muted small">別の選出をタップ（1体目が初手）→ 自分の勝率予想と理由を書いてから保存</div>
      <IconRow items={team.members.map((x) => x.species).filter(Boolean)} selected={picks} numbered onTap={toggle} />
      {picks.length > 0 && (
        <>
          <label className="field">
            自分の勝率予想：{est}%
            <input type="range" min={0} max={100} step={10} value={est} onChange={(e) => setEst(Number(e.target.value))} />
          </label>
          <textarea rows={3} placeholder="理由（どの対面で有利か、何が怖いか）" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="btn primary wide" disabled={!reason.trim()} onClick={add}>
            検討を保存
          </button>
        </>
      )}
    </Section>
  );
}
