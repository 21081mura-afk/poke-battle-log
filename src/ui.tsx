import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { search, speciesEntry, speciesList, spriteUrl, jaSpecies, type NameEntry } from './names';

// ドット絵。整数倍で拡大し、ぼかさずに表示する。新メガなどで絵がない場合は元の姿で代用。
export function Sprite(props: { species: string; size?: 0.5 | 1 | 2 }) {
  return <SpriteInner key={props.species} {...props} />;
}
function SpriteInner({ species, size = 1 }: { species: string; size?: 0.5 | 1 | 2 }) {
  const e = speciesEntry(species);
  const [stage, setStage] = useState(0);
  const px = 96 * size;
  if (!e || stage > 1)
    return (
      <div className="sprite-fallback" style={{ width: px, height: px }}>
        {jaSpecies(species).slice(0, 3)}
      </div>
    );
  return (
    <img
      className={size >= 1 ? 'sprite pixel' : 'sprite'}
      src={spriteUrl(stage === 0 ? e.sprite : e.baseSprite)}
      width={px}
      height={px}
      alt=""
      loading="lazy"
      onError={() => setStage((s) => s + 1)}
    />
  );
}

// 名前の選択。タップで全画面の検索リストを開く。suggestions は検索前に並べる候補。
export function NamePicker({
  list,
  value,
  display,
  onChange,
  placeholder = '選択',
  suggestions = [],
  className = '',
  itemClass,
}: {
  list: NameEntry[];
  value: string;
  display: (en: string) => string;
  onChange: (en: string) => void;
  placeholder?: string;
  suggestions?: string[];
  className?: string;
  itemClass?: (en: string) => string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={`picker ${value ? '' : 'empty'} ${className} ${value && itemClass ? `typed ${itemClass(value)}` : ''}`} onClick={() => setOpen(true)}>
        {value ? display(value) : placeholder}
      </button>
      {open && (
        <SearchModal
          list={list}
          display={display}
          suggestions={suggestions}
          itemClass={itemClass}
          onPick={(v) => {
            onChange(v);
            setOpen(false);
          }}
          onClear={value ? () => (onChange(''), setOpen(false)) : undefined}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function SearchModal({
  list,
  display,
  suggestions = [],
  onPick,
  onClose,
  onClear,
  withSprite = false,
  title,
  itemClass,
}: {
  list: NameEntry[];
  display: (en: string) => string;
  suggestions?: string[];
  onPick: (en: string) => void;
  onClose: () => void;
  onClear?: () => void;
  withSprite?: boolean;
  title?: string;
  itemClass?: (en: string) => string;
}) {
  const [q, setQ] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const results = q ? search(list, q).map((x) => x.en) : suggestions;
  // body直下に出す（<label>の中に置かれてもタップが親に伝わらないように）
  return createPortal(
    <div className="modal">
      <div className="modal-head">
        <input
          ref={ref}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={title ?? 'ひらがな・カタカナ・英語で検索'}
        />
        <button onClick={onClose}>閉じる</button>
      </div>
      {onClear && (
        <button className="modal-item muted" onClick={onClear}>
          （空にする）
        </button>
      )}
      <div className="modal-list">
        {results.map((en) => (
          <button key={en} className={`modal-item ${itemClass ? `typed ${itemClass(en)}` : ''}`} onClick={() => onPick(en)}>
            {withSprite && <Sprite species={en} size={0.5} />}
            {display(en)}
          </button>
        ))}
        {!q && !suggestions.length && <div className="muted pad">名前を入力してください</div>}
      </div>
    </div>,
    document.body,
  );
}

// ポケモンの選択（ドット絵つき）
export function SpeciesPicker({
  value,
  onChange,
  suggestions = [],
  size = 1,
}: {
  value: string;
  onChange: (en: string) => void;
  suggestions?: string[];
  size?: 0.5 | 1;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="species-btn" onClick={() => setOpen(true)}>
        {value ? <Sprite species={value} size={size} /> : <div className="plus">＋</div>}
        <span>{value ? jaSpecies(value) : 'ポケモン'}</span>
      </button>
      {open && (
        <SearchModal
          list={speciesList}
          display={jaSpecies}
          suggestions={suggestions}
          withSprite
          onPick={(v) => {
            onChange(v);
            setOpen(false);
          }}
          onClear={value ? () => (onChange(''), setOpen(false)) : undefined}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

// アイコンをタップして選ぶ行（選出・場のポケモンなど）
export function IconRow({
  items,
  selected = [],
  dim = [],
  onTap,
  numbered = false,
  size = 0.5,
}: {
  items: string[];
  selected?: string[];
  dim?: string[];
  onTap: (en: string) => void;
  numbered?: boolean;
  size?: 0.5 | 1;
}) {
  return (
    <div className="icon-row">
      {items.map((en) => {
        const idx = selected.indexOf(en);
        return (
          <button
            key={en}
            className={`icon ${idx >= 0 ? 'on' : ''} ${dim.includes(en) ? 'dim' : ''}`}
            onClick={() => onTap(en)}
          >
            <Sprite species={en} size={size} />
            {numbered && idx >= 0 && <span className="badge">{idx + 1}</span>}
            <span className="icon-name">{jaSpecies(en)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Chips({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button
          key={o}
          className={`chip ${value.includes(o) ? 'on' : ''}`}
          onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string | boolean>({
  options,
  value,
  onChange,
}: {
  options: { v: T; label: string }[];
  value: T | undefined;
  onChange: (v: T | undefined) => void;
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button
          key={String(o.v)}
          className={value === o.v ? 'on' : ''}
          onClick={() => onChange(value === o.v ? undefined : o.v)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h3>{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

// 長押し検出（ダメ計表示用）。短いタップは onTap、長押しは onLong。
export function useLongPress(onTap: () => void, onLong?: () => void, ms = 450) {
  const timer = useRef<number | undefined>(undefined);
  const fired = useRef(false);
  return {
    onPointerDown: () => {
      fired.current = false;
      if (!onLong) return;
      timer.current = window.setTimeout(() => {
        fired.current = true;
        onLong();
      }, ms);
    },
    onPointerUp: () => {
      clearTimeout(timer.current);
      if (!fired.current) onTap();
    },
    onPointerLeave: () => clearTimeout(timer.current),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
}

export const LOSS_TAGS = ['詰め筋負け', '読み外し', '運負け', '選出ミス', '初手ミス', '構築不利', 'プレミ', '時間切れ'];
export const WIN_TAGS = ['読み勝ち', '選出勝ち', '詰め筋通った', '運勝ち'];
export const LUCK = ['急所(自)', '急所(相)', '外れ(自)', '外れ(相)', '追加効果(自)', '追加効果(相)'];
