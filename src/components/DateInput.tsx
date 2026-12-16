import { useEffect, useId, useRef, useState } from 'react';

/**
 * 日付・日時の入力欄（YYYY/MM/DD 表記・日本語カレンダー）。
 * ブラウザ標準の <input type="date"> は表示形式・カレンダーの言語がブラウザの言語設定で変わる
 * （英語設定だと MM/DD/YYYY）ため、表示を固定するために独自に実装している。
 */

const WD = ['日', '月', '火', '水', '木', '金', '土'];
const pad = (n: number) => String(n).padStart(2, '0');
const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const display = (ymd: string) => ymd.replace(/-/g, '/');

/** 入力文字列 → YYYY-MM-DD（2026/12/5・2026-12-05・20261205 などを受け付ける）。解釈できなければ null */
const parseYmd = (text: string): string | null => {
  const s = text.normalize('NFKC').trim();
  const m = /^(\d{4})[/\-.年](\d{1,2})[/\-.月](\d{1,2})日?$/.exec(s) ?? /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? toYmd(date) : null;
};

/** 年月日の入力（値は YYYY-MM-DD、未入力は空文字） */
export function DateInput({ value, onChange, placeholder = 'YYYY/MM/DD' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [text, setText] = useState(value ? display(value) : '');
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => monthOf(value));
  const wrap = useRef<HTMLDivElement>(null);
  const popupId = useId();

  // 外から値が変わったら表示を合わせる（自動入力など）
  useEffect(() => setText(value ? display(value) : ''), [value]);

  // 枠外のクリック・Escape で閉じる
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const commitText = () => {
    if (!text.trim()) return onChange('');
    const v = parseYmd(text);
    if (v) onChange(v);
    setText(v ? display(v) : value ? display(value) : ''); // 解釈できない入力は元の値に戻す
  };

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const toggle = () => {
    if (!open) setView(monthOf(value));
    setOpen(!open);
  };

  return (
    <div className="date-input" ref={wrap}>
      <div className="date-input-box">
        <input
          value={text}
          placeholder={placeholder}
          inputMode="numeric"
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            commitText();
            setOpen(false); // カレンダー内のクリックはフォーカスを奪わないため、ここに来るのは欄から離れたときだけ
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), commitText())}
          onFocus={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={popupId}
        />
        <button type="button" className="date-input-btn" onClick={toggle} aria-label="カレンダーを開く" tabIndex={-1}>
          📅
        </button>
      </div>
      {open && <Calendar id={popupId} value={value} view={view} setView={setView} onPick={pick} onClear={() => pick('')} />}
    </div>
  );
}

/** 日時の入力（値は ISO 文字列、未入力は空文字）。日付はカレンダー、時刻は時・分の選択 */
export function DateTimeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const d = value ? new Date(value) : null;
  const valid = d && !Number.isNaN(d.getTime()) ? d : null;
  const ymd = valid ? toYmd(valid) : '';
  const hour = valid ? valid.getHours() : 9;
  const minute = valid ? valid.getMinutes() : 0;
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), minute])].sort((a, b) => a - b);

  const emit = (nextYmd: string, h: number, mi: number) => {
    if (!nextYmd) return onChange('');
    const [y, mo, da] = nextYmd.split('-').map(Number);
    onChange(new Date(y, mo - 1, da, h, mi).toISOString());
  };

  return (
    <div className="datetime-input">
      <DateInput value={ymd} onChange={(v) => emit(v, hour, minute)} />
      <select value={hour} onChange={(e) => emit(ymd, Number(e.target.value), minute)} disabled={!ymd} aria-label="時">
        {Array.from({ length: 24 }, (_, h) => (
          <option key={h} value={h}>
            {pad(h)}時
          </option>
        ))}
      </select>
      <select value={minute} onChange={(e) => emit(ymd, hour, Number(e.target.value))} disabled={!ymd} aria-label="分">
        {minutes.map((m) => (
          <option key={m} value={m}>
            {pad(m)}分
          </option>
        ))}
      </select>
    </div>
  );
}

const monthOf = (ymd: string) => {
  const base = ymd ? new Date(`${ymd}T00:00:00`) : new Date();
  return { y: base.getFullYear(), m: base.getMonth() };
};

function Calendar({
  id,
  value,
  view,
  setView,
  onPick,
  onClear,
}: {
  id: string;
  value: string;
  view: { y: number; m: number };
  setView: (v: { y: number; m: number }) => void;
  onPick: (v: string) => void;
  onClear: () => void;
}) {
  const first = new Date(view.y, view.m, 1);
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: first.getDay() }, () => null),
    ...Array.from({ length: days }, (_, i) => new Date(view.y, view.m, i + 1)),
  ];
  const today = toYmd(new Date());
  const move = (n: number) => {
    const d = new Date(view.y, view.m + n, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <div className="calendar" id={id} role="dialog" aria-label="日付を選択" onMouseDown={(e) => e.preventDefault()}>
      <div className="calendar-head">
        <button type="button" onClick={() => move(-1)} aria-label="前の月">
          ‹
        </button>
        <strong>
          {view.y}年{view.m + 1}月
        </strong>
        <button type="button" onClick={() => move(1)} aria-label="次の月">
          ›
        </button>
      </div>
      <div className="calendar-grid">
        {WD.map((w, i) => (
          <span key={w} className={`calendar-wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}`}>
            {w}
          </span>
        ))}
        {cells.map((c, i) => {
          if (!c) return <span key={`e${i}`} />;
          const v = toYmd(c);
          const cls = ['calendar-day', c.getDay() === 0 ? 'sun' : c.getDay() === 6 ? 'sat' : '', v === today ? 'today' : '', v === value ? 'selected' : '']
            .filter(Boolean)
            .join(' ');
          return (
            <button type="button" key={v} className={cls} onClick={() => onPick(v)}>
              {c.getDate()}
            </button>
          );
        })}
      </div>
      <div className="calendar-foot">
        <button type="button" className="link-btn" onClick={onClear}>
          クリア
        </button>
        <button type="button" className="link-btn" onClick={() => onPick(today)}>
          今日
        </button>
      </div>
    </div>
  );
}
