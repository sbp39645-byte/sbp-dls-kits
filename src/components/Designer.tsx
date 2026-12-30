import { downloadKitPart, slugify } from '../kit/render';
import {
  COLOR_SLOTS,
  KIT_PATTERNS,
  PATTERN_LABELS,
  type ColorSlot,
  type Kit,
  type KitPattern,
} from '../kit/types';
import { KitCanvas } from './KitCanvas';

interface DesignerProps {
  kit: Kit;
  onChange: (kit: Kit) => void;
  onSave: () => void;
  saveState: { kind: 'idle' | 'saving' | 'saved' | 'error'; message: string };
  shareUrl: string;
}

const SLOT_LABELS: Record<ColorSlot, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  accent: 'Accent',
};

const PALETTES: [string, string, string][] = [
  ['#c8102e', '#ffffff', '#101828'],
  ['#1d3fbf', '#ffffff', '#f5b301'],
  ['#0e7a3b', '#ffffff', '#12261a'],
  ['#6d28d9', '#ede9fe', '#fde047'],
  ['#0f172a', '#38bdf8', '#f472b6'],
  ['#e85d04', '#ffd166', '#14181f'],
  ['#0b0b0f', '#1c1c24', '#c6ff00'],
  ['#0f766e', '#99f6e4', '#083344'],
  ['#f1f5f9', '#2563eb', '#0f172a'],
  ['#7c2d12', '#fed7aa', '#facc15'],
];

export function Designer({ kit, onChange, onSave, saveState, shareUrl }: DesignerProps) {
  const set = <K extends keyof Kit>(key: K, value: Kit[K]) => onChange({ ...kit, [key]: value });

  const randomize = () => {
    const [primary, secondary, accent] = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const pattern = KIT_PATTERNS[Math.floor(Math.random() * KIT_PATTERNS.length)] as KitPattern;
    const pick = () => COLOR_SLOTS[Math.floor(Math.random() * COLOR_SLOTS.length)];
    onChange({
      ...kit,
      id: undefined,
      name: 'Custom Kit',
      pattern,
      primary,
      secondary,
      accent,
      sleeveMode: pick(),
      collarMode: pick(),
      shortsMode: pick(),
      socksMode: pick(),
    });
  };

  const copyShare = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      /* clipboard unavailable, the field stays selectable */
    }
  };

  return (
    <section className="designer">
      <div className="card preview-card">
        <div className="preview-stage">
          <KitCanvas kit={kit} part="shirt" size={320} className="kit-shirt" />
        </div>
        <div className="preview-row">
          <figure>
            <KitCanvas kit={kit} part="shorts" size={150} />
            <figcaption>Shorts</figcaption>
          </figure>
          <figure>
            <KitCanvas kit={kit} part="socks" size={120} />
            <figcaption>Socks</figcaption>
          </figure>
        </div>
        <div className="export-row">
          <button type="button" className="btn ghost" onClick={() => downloadKitPart(kit, 'shirt')}>
            Export shirt PNG
          </button>
          <button type="button" className="btn ghost" onClick={() => downloadKitPart(kit, 'shorts')}>
            Export shorts PNG
          </button>
          <button type="button" className="btn ghost" onClick={() => downloadKitPart(kit, 'socks')}>
            Export socks PNG
          </button>
        </div>
        <p className="hint">
          Exports are 512 × 512 px transparent PNGs — the texture size Dream League Soccer uses when you load a custom kit
          from a URL.
        </p>
      </div>

      <div className="card controls-card">
        <div className="form-grid">
          <label>
            <span>Kit name</span>
            <input
              type="text"
              value={kit.name}
              maxLength={40}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Home 2026"
            />
          </label>
          <label>
            <span>Team name</span>
            <input
              type="text"
              value={kit.team}
              maxLength={32}
              onChange={(e) => set('team', e.target.value)}
              placeholder="Dream FC"
            />
          </label>
          <label>
            <span>Sponsor text</span>
            <input
              type="text"
              value={kit.sponsor}
              maxLength={18}
              onChange={(e) => set('sponsor', e.target.value)}
              placeholder="SPONSOR"
            />
          </label>
          <label>
            <span>Squad number</span>
            <input
              type="text"
              inputMode="numeric"
              value={kit.number}
              maxLength={3}
              onChange={(e) => set('number', e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="10"
            />
          </label>
          <label className="full">
            <span>Pattern</span>
            <select value={kit.pattern} onChange={(e) => set('pattern', e.target.value as KitPattern)}>
              {KIT_PATTERNS.map((p) => (
                <option key={p} value={p}>
                  {PATTERN_LABELS[p]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="palette-grid">
          {COLOR_SLOTS.map((slot) => (
            <label key={slot} className="color-field">
              <span>{SLOT_LABELS[slot]}</span>
              <span className="color-input">
                <input type="color" value={kit[slot]} onChange={(e) => set(slot, e.target.value)} aria-label={`${SLOT_LABELS[slot]} colour`} />
                <code>{kit[slot]}</code>
              </span>
            </label>
          ))}
        </div>

        <div className="mode-grid">
          <label>
            <span>Sleeves</span>
            <select value={kit.sleeveMode} onChange={(e) => set('sleeveMode', e.target.value as ColorSlot)}>
              {COLOR_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {SLOT_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Collar &amp; trim</span>
            <select value={kit.collarMode} onChange={(e) => set('collarMode', e.target.value as ColorSlot)}>
              {COLOR_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {SLOT_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Shorts</span>
            <select value={kit.shortsMode} onChange={(e) => set('shortsMode', e.target.value as ColorSlot)}>
              {COLOR_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {SLOT_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Socks</span>
            <select value={kit.socksMode} onChange={(e) => set('socksMode', e.target.value as ColorSlot)}>
              {COLOR_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {SLOT_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="action-row">
          <button type="button" className="btn primary" onClick={onSave} disabled={saveState.kind === 'saving'}>
            {saveState.kind === 'saving' ? 'Saving…' : 'Save kit'}
          </button>
          <button type="button" className="btn ghost" onClick={randomize}>
            Surprise me
          </button>
        </div>

        {saveState.message ? (
          <p className={`status ${saveState.kind}`} role="status">
            {saveState.message}
          </p>
        ) : null}

        {shareUrl ? (
          <div className="share-row">
            <input type="text" readOnly value={shareUrl} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn ghost" onClick={copyShare}>
              Copy
            </button>
          </div>
        ) : null}
        <p className="hint">Saved kits get a share link (/?kit=…) and appear in the gallery for anyone using this site.</p>
        <p className="hint">
          Working on: <strong>{kit.name || 'Untitled kit'}</strong>
          {kit.id ? ` · id ${kit.id}` : ' · not saved yet'}
        </p>
      </div>
    </section>
  );
}

export { slugify };
