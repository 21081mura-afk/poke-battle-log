import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addOppMove, db, getOpp, saveOpp, settings } from '../db';
import { calcFeature } from '../features';
import { jaMove, jaSpecies, moveList, typeClass } from '../names';
import {
  Chips,
  IconRow,
  LOSS_TAGS,
  LUCK,
  SearchModal,
  Section,
  Seg,
  SpeciesPicker,
  WIN_TAGS,
  useLongPress,
} from '../ui';
import type { Action, Hp, Match, OppInfo, Team, Turn } from '../types';
import { endActive, faintedSets, frequentOpps, predictionHit } from '../logic';

export function RecordScreen() {
  const live = useLiveQuery(() => db.matches.where('status').equals('live').first(), []);
  if (live === undefined) return <Setup />;
  return <Battle match={live} />;
}

// ── 試合前：相手6体・予想・選出 ───────────────────────
function Setup() {
  const teams = useLiveQuery(() => db.teams.orderBy('createdAt').reverse().toArray(), []);
  const last = useLiveQuery(() => db.matches.orderBy('date').reverse().first(), []);
  const recentOpps = useLiveQuery(async () => frequentOpps(await db.matches.toArray()), []);
  const [teamId, setTeamId] = useState<number>();
  const [myRate, setMyRate] = useState('');
  const [oppRate, setOppRate] = useState('');
  const [opp6, setOpp6] = useState<string[]>(Array(6).fill(''));
  const [predLead, setPredLead] = useState<string>();
  const [predPicks, setPredPicks] = useState<string[]>([]);
  const [myPicks, setMyPicks] = useState<string[]>([]);

  useEffect(() => {
    if (teamId === undefined && teams?.length) setTeamId(last?.teamId ?? teams[0].id);
  }, [teams, last, teamId]);
  useEffect(() => {
    if (last?.myRate && !myRate) setMyRate(String(last.myRate));
  }, [last]); // eslint-disable-line

  const team = teams?.find((t) => t.id === teamId);
  if (teams && teams.length === 0)
    return <div className="screen muted pad">先に「構築」タブで構築を登録してください。</div>;
  if (!team) return null;

  const opps = opp6.filter(Boolean);
  const toggle = (list: string[], v: string, max: number) =>
    list.includes(v) ? list.filter((x) => x !== v) : list.length < max ? [...list, v] : list;

  const start = async () => {
    const m: Match = {
      date: Date.now(),
      teamId: team.id!,
      groupId: team.groupId,
      myRate: Number(myRate) || undefined,
      oppRate: Number(oppRate) || undefined,
      opp6: opps,
      predLead,
      predPicks,
      myPicks,
      oppPicks: [],
      turns: [],
      tags: [],
      judge: { bestPicks: [] },
      whatIfs: [],
      memo: '',
      status: 'live',
    };
    await db.matches.add(m);
  };

  return (
    <div className="screen">
      <div className="grid2">
        <label className="field">
          構築
          <select value={teamId} onChange={(e) => setTeamId(Number(e.target.value))}>
            {teams!.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name || '（名前なし）'} v{t.version}
              </option>
            ))}
          </select>
        </label>
        <div className="grid2">
          <label className="field">
            自分のレート
            <input inputMode="numeric" value={myRate} onChange={(e) => setMyRate(e.target.value)} />
          </label>
          <label className="field">
            相手のレート
            <input inputMode="numeric" value={oppRate} onChange={(e) => setOppRate(e.target.value)} />
          </label>
        </div>
      </div>
      <Section title="相手の6体">
        <div className="opp6">
          {opp6.map((s, i) => (
            <SpeciesPicker
              key={i}
              value={s}
              size={0.5}
              suggestions={(recentOpps ?? []).filter((x) => !opp6.includes(x))}
              onChange={(v) => setOpp6(opp6.map((x, j) => (j === i ? v : x)))}
            />
          ))}
        </div>
      </Section>
      {opps.length > 0 && (
        <Section title="想定：相手の初手">
          <IconRow items={opps} selected={predLead ? [predLead] : []} onTap={(v) => setPredLead(predLead === v ? undefined : v)} />
        </Section>
      )}
      {opps.length > 0 && (
        <Section title="想定：相手の選出">
          <IconRow items={opps} selected={predPicks} onTap={(v) => setPredPicks(toggle(predPicks, v, 3))} />
        </Section>
      )}
      <Section title="自分の選出（タップ順・1体目が初手）">
        <IconRow
          items={team.members.map((m) => m.species).filter(Boolean)}
          selected={myPicks}
          numbered
          onTap={(v) => setMyPicks(toggle(myPicks, v, 3))}
        />
      </Section>
      <button className="btn primary wide big" disabled={!opps.length || myPicks.length < 1} onClick={start}>
        試合開始
      </button>
    </div>
  );
}

// ── 試合中：ターン入力 ───────────────────────────────
interface Draft {
  my: Action;
  opp: Action;
  order?: 'first' | 'second';
  faintMe: boolean;
  faintOpp: boolean;
  hpMe?: Hp;
  hpOpp?: Hp;
  luck: string[];
}
const emptyDraft = (): Draft => ({ my: { kind: 'none' }, opp: { kind: 'none' }, faintMe: false, faintOpp: false, luck: [] });

function Battle({ match }: { match: Match }) {
  const team = useLiveQuery(() => db.teams.get(match.teamId), [match.teamId]) as Team | undefined;
  const last = match.turns[match.turns.length - 1];
  const [myActive, setMyActive] = useState(last ? endActive(last, 'me') : match.myPicks[0]);
  const [oppActive, setOppActive] = useState(last ? endActive(last, 'opp') : (match.oppPicks[0] ?? ''));
  const [d, setD] = useState<Draft>(emptyDraft());
  const [oppInfo, setOppInfo] = useState<OppInfo | null>(null);
  const [addMove, setAddMove] = useState(false);
  const [calcFor, setCalcFor] = useState<{ side: 'me' | 'opp'; move: string } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (oppActive) getOpp(oppActive).then(setOppInfo);
    else setOppInfo(null);
  }, [oppActive]);

  const fainted = useMemo(() => faintedSets(match.turns), [match.turns]);
  const me = team?.members.find((m) => m.species === myActive);
  const calcOn = !!calcFeature && settings.calcEnabled;

  if (finishing) return <Finish match={match} team={team} onBack={() => setFinishing(false)} />;
  if (!team) return null;

  const setOppActiveAndSeen = async (v: string) => {
    setOppActive(v);
    if (!match.oppPicks.includes(v)) await db.matches.update(match.id!, { oppPicks: [...match.oppPicks, v] });
  };

  const nextTurn = async () => {
    if (!oppActive) return alert('相手の場のポケモンを選んでください');
    const { my, opp, order, faintMe, faintOpp, hpMe, hpOpp, luck } = d;
    const turn: Turn = { n: match.turns.length + 1, myActive, oppActive, my, opp, order, faintMe, faintOpp, hpMe, hpOpp, luck };
    const oppPicks = [...match.oppPicks];
    if (d.opp.kind === 'switch' && !oppPicks.includes(d.opp.name)) oppPicks.push(d.opp.name);
    await db.matches.update(match.id!, { turns: [...match.turns, turn], oppPicks });
    setMyActive(endActive(turn, 'me'));
    setOppActive(endActive(turn, 'opp'));
    setD(emptyDraft());
    setMore(false);
  };
  const undo = async () => {
    const turns = match.turns.slice(0, -1);
    await db.matches.update(match.id!, { turns });
    const prev = match.turns[match.turns.length - 1];
    if (prev) {
      setMyActive(prev.myActive);
      setOppActive(prev.oppActive);
      setD({ ...emptyDraft(), ...prev });
    }
  };
  const abandon = async () => {
    if (confirm('この試合の記録を破棄しますか？')) await db.matches.delete(match.id!);
  };

  const myBench = match.myPicks.filter((s) => s !== myActive && !fainted.me.has(s));
  const oppBench = match.opp6.filter((s) => s !== oppActive && !fainted.opp.has(s));
  const actBtn = (side: 'me' | 'opp', a: Action, label: string, cls = '') => {
    const cur = side === 'me' ? d.my : d.opp;
    const on = cur.kind === a.kind && 'name' in cur && 'name' in a && cur.name === a.name;
    return { on, label, cls, a, side };
  };

  return (
    <div className="screen battle">
      <div className="row between">
        <b>ターン {match.turns.length + 1}</b>
        <div className="row">
          {match.turns.length > 0 && <button onClick={undo}>1つ戻す</button>}
          <button onClick={abandon}>破棄</button>
        </div>
      </div>

      <div className="side opp">
        <div className="side-label">相手</div>
        <IconRow
          items={match.opp6}
          selected={oppActive ? [oppActive] : []}
          dim={[...fainted.opp, ...match.opp6.filter((s) => !match.oppPicks.includes(s) && s !== oppActive)]}
          onTap={setOppActiveAndSeen}
        />
        <Seg
          options={[{ v: 'high', label: 'HP多' }, { v: 'mid', label: '半分' }, { v: 'low', label: '少' }] as { v: Hp; label: string }[]}
          value={d.hpOpp}
          onChange={(hpOpp) => setD({ ...d, hpOpp })}
        />
      </div>
      <div className="side me">
        <div className="side-label">自分</div>
        <IconRow items={match.myPicks} selected={[myActive]} dim={[...fainted.me]} onTap={setMyActive} size={0.5} />
        <Seg
          options={[{ v: 'high', label: 'HP多' }, { v: 'mid', label: '半分' }, { v: 'low', label: '少' }] as { v: Hp; label: string }[]}
          value={d.hpMe}
          onChange={(hpMe) => setD({ ...d, hpMe })}
        />
      </div>

      <div className="actions">
        <div className="col">
          <div className="side-label">自分の行動{calcOn && <span className="muted small">（長押しでダメ計）</span>}</div>
          {(me?.moves ?? []).filter(Boolean).map((mv) => (
            <ActBtn
              key={mv}
              {...actBtn('me', { kind: 'move', name: mv }, jaMove(mv), `typed ${typeClass(mv)}`)}
              onPick={(a) => setD({ ...d, my: a })}
              onLong={calcOn && oppInfo ? () => setCalcFor({ side: 'me', move: mv }) : undefined}
            />
          ))}
          {myBench.map((s) => (
            <ActBtn key={s} {...actBtn('me', { kind: 'switch', name: s }, `→ ${jaSpecies(s)}`, 'switch')} onPick={(a) => setD({ ...d, my: a })} />
          ))}
        </div>
        <div className="col">
          <div className="side-label">相手の行動</div>
          {(oppInfo?.moves ?? []).map((mv) => (
            <ActBtn
              key={mv}
              {...actBtn('opp', { kind: 'move', name: mv }, jaMove(mv), `typed ${typeClass(mv)}`)}
              onPick={(a) => setD({ ...d, opp: a })}
              onLong={calcOn && me ? () => setCalcFor({ side: 'opp', move: mv }) : undefined}
            />
          ))}
          {oppActive && (
            <button className="act add" onClick={() => setAddMove(true)}>
              ＋ 技
            </button>
          )}
          {oppBench.map((s) => (
            <ActBtn key={s} {...actBtn('opp', { kind: 'switch', name: s }, `→ ${jaSpecies(s)}`, 'switch')} onPick={(a) => setD({ ...d, opp: a })} />
          ))}
        </div>
      </div>

      <div className="row wrap">
        <Seg
          options={[{ v: 'first', label: '自分が先' }, { v: 'second', label: '自分が後' }] as { v: 'first' | 'second'; label: string }[]}
          value={d.order}
          onChange={(order) => setD({ ...d, order })}
        />
        <button className={`toggle ${d.faintMe ? 'on' : ''}`} onClick={() => setD({ ...d, faintMe: !d.faintMe })}>
          自分が倒れた
        </button>
        <button className={`toggle ${d.faintOpp ? 'on' : ''}`} onClick={() => setD({ ...d, faintOpp: !d.faintOpp })}>
          相手が倒れた
        </button>
        <button className="toggle" onClick={() => setMore(!more)}>
          運要素 {d.luck.length ? `(${d.luck.length})` : ''}
        </button>
      </div>
      {more && <Chips options={LUCK} value={d.luck} onChange={(luck) => setD({ ...d, luck })} />}

      <div className="thumb-bar">
        <button className="btn" onClick={() => setFinishing(true)}>
          試合終了
        </button>
        <button className="btn primary big" onClick={nextTurn}>
          次のターン →
        </button>
      </div>

      <TurnLog turns={match.turns.slice(-3).reverse()} />

      {addMove && oppActive && (
        <SearchModal
          list={moveList}
          display={jaMove}
          itemClass={typeClass}
          title={`${jaSpecies(oppActive)} の技を検索`}
          onClose={() => setAddMove(false)}
          onPick={async (mv) => {
            await addOppMove(oppActive, mv);
            setOppInfo(await getOpp(oppActive));
            setD({ ...d, opp: { kind: 'move', name: mv } });
            setAddMove(false);
          }}
        />
      )}
      {calcFor && calcFeature && me && oppInfo && (
        <calcFeature.TurnCalcPanel
          attackerSide={calcFor.side}
          move={calcFor.move}
          me={me}
          opp={oppInfo}
          onOppChange={async (o) => {
            setOppInfo(o);
            await saveOpp(o);
          }}
          onClose={() => setCalcFor(null)}
        />
      )}
    </div>
  );
}

function ActBtn({
  on,
  label,
  cls,
  a,
  onPick,
  onLong,
}: {
  on: boolean;
  label: string;
  cls: string;
  a: Action;
  onPick: (a: Action) => void;
  onLong?: () => void;
}) {
  const lp = useLongPress(() => onPick(a), onLong);
  return (
    <button className={`act ${cls} ${on ? 'on' : ''}`} {...lp}>
      {label}
    </button>
  );
}

export function actionLabel(a: Action) {
  if (a.kind === 'move') return jaMove(a.name);
  if (a.kind === 'switch') return `→${jaSpecies(a.name)}`;
  return '—';
}

export function TurnLog({ turns, onTap }: { turns: Turn[]; onTap?: (t: Turn) => void }) {
  return (
    <div className="turnlog">
      {turns.map((t) => (
        <div key={t.n} className={`turn ${t.branch ? 'branch' : ''}`} onClick={() => onTap?.(t)}>
          <span className="tn">{t.n}</span>
          <span>
            {jaSpecies(t.myActive)}：{actionLabel(t.my)}
            {t.faintMe && ' ✕'}
          </span>
          <span className="muted">{t.order === 'first' ? '先' : t.order === 'second' ? '後' : ''}</span>
          <span>
            {jaSpecies(t.oppActive)}：{actionLabel(t.opp)}
            {t.faintOpp && ' ✕'}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── 試合後：勝敗・タグ・自己判定 ────────────────────────
function Finish({ match, team, onBack }: { match: Match; team?: Team; onBack: () => void }) {
  const [m, setM] = useState<Match>({ ...match, judge: { ...match.judge, predHit: match.judge.predHit ?? predictionHit(match) } });
  const save = async () => {
    await db.matches.put({ ...m, status: 'done' });
  };
  const yn = [
    { v: true, label: 'はい' },
    { v: false, label: 'いいえ' },
  ];
  const toggle3 = (list: string[], v: string) =>
    list.includes(v) ? list.filter((x) => x !== v) : list.length < 3 ? [...list, v] : list;
  return (
    <div className="screen">
      <button onClick={onBack}>← ターン入力に戻る</button>
      <div className="row">
        <button className={`result win ${m.result === 'win' ? 'on' : ''}`} onClick={() => setM({ ...m, result: 'win' })}>
          勝ち
        </button>
        <button className={`result lose ${m.result === 'lose' ? 'on' : ''}`} onClick={() => setM({ ...m, result: 'lose' })}>
          負け
        </button>
      </div>
      <Section title={m.result === 'win' ? '勝因' : '敗因'}>
        <Chips options={m.result === 'win' ? WIN_TAGS : LOSS_TAGS} value={m.tags} onChange={(tags) => setM({ ...m, tags })} />
      </Section>
      <Section title="自己判定">
        <div className="judge">
          <span>想定（相手の初手・選出）は当たった？</span>
          <Seg options={yn} value={m.judge.predHit} onChange={(predHit) => setM({ ...m, judge: { ...m.judge, predHit } })} />
          <span>想定に対して自分の選出は良かった？</span>
          <Seg options={yn} value={m.judge.pickGoodVsPred} onChange={(v) => setM({ ...m, judge: { ...m.judge, pickGoodVsPred: v } })} />
          <span>出し負けたとき引き先はいた？</span>
          <Seg options={yn} value={m.judge.pivot} onChange={(pivot) => setM({ ...m, judge: { ...m.judge, pivot } })} />
        </div>
      </Section>
      {team && (
        <Section title="正解だと思う選出（任意・1体目が初手）">
          <IconRow
            items={team.members.map((x) => x.species).filter(Boolean)}
            selected={m.judge.bestPicks}
            numbered
            onTap={(v) => setM({ ...m, judge: { ...m.judge, bestPicks: toggle3(m.judge.bestPicks, v) } })}
          />
        </Section>
      )}
      <label className="field">
        メモ
        <textarea rows={3} value={m.memo} onChange={(e) => setM({ ...m, memo: e.target.value })} />
      </label>
      <button className="btn primary wide big" disabled={!m.result} onClick={save}>
        保存して終了
      </button>
    </div>
  );
}
