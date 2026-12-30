import { useCallback, useEffect, useMemo, useState } from 'react';
import { Designer } from './components/Designer';
import { KitCanvas } from './components/KitCanvas';
import { PRESET_KITS } from './kit/presets';
import { slugify } from './kit/render';
import { EMPTY_KIT, type Kit } from './kit/types';

type Tab = 'gallery' | 'designer';

interface SaveState {
  kind: 'idle' | 'saving' | 'saved' | 'error';
  message: string;
}

export default function App() {
  const presets = useMemo<Kit[]>(() => PRESET_KITS.map((k) => ({ ...k, id: slugify(k.name) })), []);
  const [tab, setTab] = useState<Tab>('gallery');
  const [customKits, setCustomKits] = useState<Kit[]>([]);
  const [draft, setDraft] = useState<Kit>({ ...EMPTY_KIT });
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'idle', message: '' });
  const [shareUrl, setShareUrl] = useState('');
  const [galleryError, setGalleryError] = useState('');
  const [loading, setLoading] = useState(true);

  const openKit = useCallback((kit: Kit) => {
    setDraft({ ...kit });
    setShareUrl(kit.id ? `${window.location.origin}/?kit=${kit.id}` : '');
    setSaveState({ kind: 'idle', message: '' });
    setTab('designer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadCustomKits = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/kits');
      if (!res.ok) throw new Error(`API responded with HTTP ${res.status}`);
      const data = (await res.json()) as { kits?: Kit[] };
      const list = Array.isArray(data.kits) ? data.kits : [];
      setCustomKits(list);
      setGalleryError('');
      const requestedId = new URLSearchParams(window.location.search).get('kit');
      if (requestedId) {
        const match = list.find((k) => k.id === requestedId) ?? presets.find((k) => k.id === requestedId);
        if (match) openKit(match);
      }
    } catch (err) {
      setGalleryError(err instanceof Error ? err.message : 'Could not load kits');
    } finally {
      setLoading(false);
    }
  }, [openKit, presets]);

  useEffect(() => {
    void loadCustomKits();
  }, [loadCustomKits]);

  const saveKit = useCallback(async (kit: Kit) => {
    setSaveState({ kind: 'saving', message: 'Saving kit…' });
    try {
      const res = await fetch('/api/kits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kit),
      });
      const data = (await res.json().catch(() => ({}))) as { kit?: Kit; error?: string };
      if (!res.ok || !data.kit) throw new Error(data.error || `API responded with HTTP ${res.status}`);
      const saved = data.kit;
      setCustomKits((prev) => [saved, ...prev.filter((k) => k.id !== saved.id)]);
      setDraft(saved);
      setShareUrl(`${window.location.origin}/?kit=${saved.id}`);
      setSaveState({ kind: 'saved', message: `Saved “${saved.name}” — everyone visiting this site can see it in the gallery.` });
    } catch (err) {
      setSaveState({ kind: 'error', message: err instanceof Error ? err.message : 'Could not save the kit' });
    }
  }, []);

  const deleteKit = useCallback(async (kit: Kit) => {
    if (!kit.id) return;
    try {
      const res = await fetch(`/api/kits/${encodeURIComponent(kit.id)}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) throw new Error(`API responded with HTTP ${res.status}`);
      setCustomKits((prev) => prev.filter((k) => k.id !== kit.id));
      setDraft((prev) => (prev.id === kit.id ? { ...prev, id: undefined } : prev));
      setShareUrl((prev) => (prev.endsWith(`/?kit=${kit.id}`) ? '' : prev));
    } catch (err) {
      setGalleryError(err instanceof Error ? err.message : 'Could not delete the kit');
    }
  }, []);

  return (
    <div className="app">
      <header className="site-header">
        <div>
          <h1>DLS Kits Studio</h1>
          <p>Design Dream League Soccer shirt, shorts and socks textures — export 512 px PNGs or save kits to share.</p>
        </div>
        <nav className="tabs" aria-label="Sections">
          <button type="button" className={tab === 'gallery' ? 'tab active' : 'tab'} onClick={() => setTab('gallery')}>
            Gallery
          </button>
          <button type="button" className={tab === 'designer' ? 'tab active' : 'tab'} onClick={() => setTab('designer')}>
            Designer
          </button>
        </nav>
      </header>

      <main>
        {tab === 'gallery' ? (
          <>
            {(galleryError || loading) && (
              <p className={galleryError ? 'banner error' : 'banner'} role="status">
                {galleryError ? `Saved kits unavailable: ${galleryError}` : 'Loading saved kits…'}
              </p>
            )}
            <h2 className="section-title">Community kits {customKits.length ? `(${customKits.length})` : ''}</h2>
            {customKits.length === 0 ? (
              <p className="empty">No saved kits yet. Head to the Designer and hit “Save kit” to publish the first one.</p>
            ) : (
              <div className="gallery-grid">
                {customKits.map((kit) => (
                  <article key={kit.id ?? kit.name} className="card kit-card">
                    <div className="kit-card-art">
                      <KitCanvas kit={kit} part="shirt" size={200} />
                      <div className="kit-card-thumbs">
                        <KitCanvas kit={kit} part="shorts" size={96} />
                        <KitCanvas kit={kit} part="socks" size={96} />
                      </div>
                    </div>
                    <div className="kit-card-body">
                      <h3>{kit.name}</h3>
                      <p>{kit.team || '—'}</p>
                      <div className="swatches">
                        <span style={{ background: kit.primary }} />
                        <span style={{ background: kit.secondary }} />
                        <span style={{ background: kit.accent }} />
                      </div>
                      <div className="kit-card-actions">
                        <button type="button" className="btn primary small" onClick={() => openKit(kit)}>
                          Customize
                        </button>
                        <button type="button" className="btn ghost small" onClick={() => deleteKit(kit)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <h2 className="section-title">Preset kits</h2>
            <div className="gallery-grid">
              {presets.map((kit) => (
                <article key={kit.id} className="card kit-card">
                  <div className="kit-card-art">
                    <KitCanvas kit={kit} part="shirt" size={200} />
                    <div className="kit-card-thumbs">
                      <KitCanvas kit={kit} part="shorts" size={96} />
                      <KitCanvas kit={kit} part="socks" size={96} />
                    </div>
                  </div>
                  <div className="kit-card-body">
                    <h3>{kit.name}</h3>
                    <p>{kit.team}</p>
                    <div className="swatches">
                      <span style={{ background: kit.primary }} />
                      <span style={{ background: kit.secondary }} />
                      <span style={{ background: kit.accent }} />
                    </div>
                    <div className="kit-card-actions">
                      <button type="button" className="btn primary small" onClick={() => openKit({ ...kit, id: undefined })}>
                        Customize
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <Designer kit={draft} onChange={setDraft} onSave={() => saveKit(draft)} saveState={saveState} shareUrl={shareUrl} />
        )}
      </main>

      <footer className="site-footer">
        <p>
          Unofficial fan-made tool, not affiliated with First Touch Games. Kits are procedurally drawn vector art on canvas —
          export them and load them as custom kits in Dream League Soccer.
        </p>
      </footer>
    </div>
  );
}
