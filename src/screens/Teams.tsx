import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, exportAll, importAll, settings } from '../db';
import { calcFeature } from '../features';
import {
  abilityList,
  itemList,
  jaAbility,
  jaItem,
  jaMove,
  jaNature,
  jaSpecies,
  moveList,
  natureList,
  typeClass,
} from '../names';
import { NamePicker, Section, SpeciesPicker, Sprite } from '../ui';
import { emptyMember, type Member, type StatKey, type Team } from '../types';

const SP_TOTAL = 66;
const SP_MAX = 32;

const STATS: { k: StatKey; label: string }[] = [
  { k: 'hp', label: 'H' },
  { k: 'atk', label: 'A' },
  { k: 'def', label: 'B' },
  { k: 'spa', label: 'C' },
  { k: 'spd', label: 'D' },
  { k: 'spe', label: 'S' },
];

export function TeamsScreen() {
  const teams = useLiveQuery(() => db.teams.orderBy('createdAt').reverse().toArray(), []);
  const [editing, setEditing] = useState<Team | null>(null);

  if (editing) return <TeamEditor team={editing} onDone={() => setEditing(null)} />;

  const newTeam = (): Team => ({
    groupId: 0,
    version: 1,
    versionNote: '',
    name: '',
    teamCode: '',
    members: Array.from({ length: 6 }, emptyMember),
    memo: '',
    createdAt: Date.now(),
  });

  return (
    <div className="screen">
      <button className="btn primary wide" onClick={() => setEditing(newTeam())}>
        ＋ 構築を登録
      </button>
      {teams?.map((t) => (
        <div key={t.id} className="card" onClick={() => setEditing(t)}>
          <div className="row between">
            <b>
              {t.name || '（名前なし）'} <span className="muted">v{t.version}</span>
            </b>
            {t.teamCode && <CopyCode code={t.teamCode} />}
          </div>
          <div className="icon-row tight">
            {t.members.filter((m) => m.species).map((m, i) => (
              <Sprite key={i} species={m.species} size={0.5} />
            ))}
          </div>
          {t.versionNote && <div className="muted small">変更：{t.versionNote}</div>}
        </div>
      ))}
      {teams?.length === 0 && <div className="muted pad">まだ構築がありません</div>}
      <SettingsBox />
    </div>
  );
}

function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="code"
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(code);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
    >
      {done ? 'コピーしました' : `${code} ⧉`}
    </button>
  );
}

function TeamEditor({ team, onDone }: { team: Team; onDone: () => void }) {
  const [t, setTState] = useState<Team>(structuredClone(team));
  const [open, setOpen] = useState<number | null>(null);
  const [saved, setSaved] = useState(true);
  // 入力するたびに自動保存する（戻る・タブ切替でも消えないように）
  const latest = useRef(t);
  const timer = useRef<number | undefined>(undefined);
  const persist = async () => {
    clearTimeout(timer.current);
    const cur = latest.current;
    if (cur.id) await db.teams.put(cur);
    else {
      const id = (await db.teams.add({ ...cur, groupId: 0 })) as number;
      await db.teams.update(id, { groupId: id });
      latest.current = { ...cur, id, groupId: id };
      setTState(latest.current);
    }
    setSaved(true);
  };
  const setT = (nt: Team) => {
    latest.current = { ...nt, id: latest.current.id, groupId: latest.current.groupId };
    setTState(latest.current);
    setSaved(false);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(persist, 400);
  };
  useEffect(
    () => () => {
      // 画面を離れるときに未保存分を書き込む
      if (timer.current !== undefined) {
        clearTimeout(timer.current);
        void persist();
      }
    },
    [], // eslint-disable-line
  );
  const setMember = (i: number, m: Member) =>
    setT({ ...t, members: t.members.map((x, j) => (j === i ? m : x)) });

  const save = async () => {
    await persist();
    timer.current = undefined;
    onDone();
  };
  const saveAsVersion = async () => {
    const note = prompt('変更内容のメモ（例：ゴリランダーの持ち物をハチマキに）') ?? '';
    const { id: _omit, ...rest } = t;
    void _omit;
    const all = await db.teams.where('groupId').equals(t.groupId).toArray();
    const version = Math.max(...all.map((x) => x.version)) + 1;
    await db.teams.add({ ...rest, version, versionNote: note, createdAt: Date.now() });
    onDone();
  };
  const remove = async () => {
    if (t.id && confirm('この構築を削除しますか？（対戦記録は残ります）')) {
      await db.teams.delete(t.id);
      onDone();
    }
  };

  return (
    <div className="screen">
      <div className="row between">
        <button onClick={save}>← 戻る</button>
        <span className="muted small">
          {t.id ? `v${t.version}・` : ''}
          {saved ? '自動保存済み' : '保存中…'}
        </span>
      </div>
      <label className="field">
        構築名
        <input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} />
      </label>
      <label className="field">
        チームコード
        <input value={t.teamCode} onChange={(e) => setT({ ...t, teamCode: e.target.value.trim() })} />
      </label>
      <div className="member-grid">
        {t.members.map((m, i) => (
          <div key={i} className={`member ${open === i ? 'open' : ''}`}>
            <div className="member-head" onClick={() => setOpen(open === i ? null : i)}>
              {m.species ? <Sprite species={m.species} size={0.5} /> : <div className="plus">＋</div>}
              <div>
                <b>{m.species ? jaSpecies(m.species) : `${i + 1}体目`}</b>
                <div className="muted small">
                  {[m.item && jaItem(m.item), m.moves.map(jaMove).join('・')].filter(Boolean).join(' / ')}
                </div>
              </div>
            </div>
            {open === i && <MemberEditor m={m} onChange={(nm) => setMember(i, nm)} />}
          </div>
        ))}
      </div>
      <label className="field">
        構築メモ（想定する選出、苦手な相手など）
        <textarea value={t.memo} onChange={(e) => setT({ ...t, memo: e.target.value })} rows={3} />
      </label>
      <button className="btn primary wide" onClick={save}>
        完了
      </button>
      {t.id && (
        <button className="btn wide" onClick={saveAsVersion}>
          新しいバージョンとして保存
        </button>
      )}
      {t.id && (
        <button className="btn danger wide" onClick={remove}>
          削除
        </button>
      )}
    </div>
  );
}

function MemberEditor({ m, onChange }: { m: Member; onChange: (m: Member) => void }) {
  const total = Object.values(m.sp).reduce((a, b) => a + b, 0);
  return (
    <div className="member-body">
      <SpeciesPicker value={m.species} onChange={(species) => onChange({ ...m, species })} />
      <div className="grid2">
        <div className="lbl">
          持ち物
          <NamePicker list={itemList} value={m.item} display={jaItem} onChange={(item) => onChange({ ...m, item })} />
        </div>
        <div className="lbl">
          特性
          <NamePicker
            list={abilityList}
            value={m.ability}
            display={jaAbility}
            onChange={(ability) => onChange({ ...m, ability })}
          />
        </div>
        <div className="lbl">
          性格
          <NamePicker
            list={natureList}
            value={m.nature}
            display={jaNature}
            suggestions={natureList.map((n) => n.en)}
            onChange={(nature) => onChange({ ...m, nature })}
          />
        </div>
      </div>
      <div className={`small ${total > SP_TOTAL ? 'over' : 'muted'}`}>
        能力ポイント 合計 {total} / {SP_TOTAL}（1つの能力は最大 {SP_MAX}）
      </div>
      <div className="sp-grid">
        {STATS.map(({ k, label }) => (
          <label key={k}>
            {label}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={SP_MAX}
              value={m.sp[k] || ''}
              onChange={(e) => {
                // 1つは最大32、合計は最大66。超える分は入る上限までに丸める
                const rest = SP_TOTAL - (total - m.sp[k]);
                const v = Math.max(0, Math.min(Number(e.target.value) || 0, SP_MAX, rest));
                onChange({ ...m, sp: { ...m.sp, [k]: v } });
              }}
            />
          </label>
        ))}
      </div>
      <div className="grid2">
        {[0, 1, 2, 3].map((i) => (
          <NamePicker
            key={i}
            list={moveList}
            value={m.moves[i] ?? ''}
            display={jaMove}
            itemClass={typeClass}
            placeholder={`技${i + 1}`}
            onChange={(mv) => {
              const moves = [...m.moves];
              moves[i] = mv;
              onChange({ ...m, moves: moves.filter((x, j) => x || j < 4).slice(0, 4) });
            }}
          />
        ))}
      </div>
      <textarea
        placeholder="メモ（調整意図など）"
        value={m.memo}
        onChange={(e) => onChange({ ...m, memo: e.target.value })}
        rows={2}
      />
    </div>
  );
}

function SettingsBox() {
  const [calcOn, setCalcOn] = useState(settings.calcEnabled);
  const counts = useLiveQuery(async () => ({ teams: await db.teams.count(), matches: await db.matches.count() }), []);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);
  return (
    <Section title="設定・バックアップ">
      {calcFeature && (
        <label className="row">
          <input
            type="checkbox"
            checked={calcOn}
            onChange={(e) => {
              settings.calcEnabled = e.target.checked;
              setCalcOn(e.target.checked);
            }}
          />
          ダメ計とダメ計を使った敗因表示を使う
        </label>
      )}
      <div className="muted small">
        保存状況：構築 {counts?.teams ?? '-'} 件・試合 {counts?.matches ?? '-'} 件／保存領域の保護{' '}
        {persisted === null ? '不明' : persisted ? 'あり' : 'なし'}
      </div>
      <div className="muted small">
        記録はこの端末のブラウザ内だけに保存されます。プライベートブラウズでは閉じると消えます。Safariとホーム画面のアプリは保存場所が別です。機種変更やブラウザのデータ削除に備えて、ときどき書き出してください。
      </div>
      <div className="row">
        <button
          className="btn"
          onClick={async () => {
            const blob = new Blob([await exportAll()], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `battle-log-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
          }}
        >
          書き出し
        </button>
        <label className="btn">
          読み込み
          <input
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f && confirm('今のデータを読み込んだデータで置き換えます。よろしいですか？')) {
                await importAll(await f.text());
              }
            }}
          />
        </label>
      </div>
    </Section>
  );
}
