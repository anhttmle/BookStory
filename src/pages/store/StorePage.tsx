import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Coins, LoaderCircle } from 'lucide-react';
import { ART_PRESETS, PALETTES, TYPEFACES } from '../../data/book';
import { api, errorMessage } from '../../lib/api';
import type { PaletteId, PresetArtId, TypefaceId } from '../../types';
import type { CreditPack, Material, Wallet } from '../../../shared/store';
import { LoadError, Loading, Notice, PageShell, useToast } from '../shared';
import type { SessionUser } from '../../../shared/api';

type StoreData = Wallet & { materials: Material[]; packs: CreditPack[] };

const KIND_LABEL = { artwork: 'Artwork', palette: 'Palettes', typeface: 'Typefaces' } as const;

function Preview({ material }: { material: Material }) {
  const id = material.id.split(':')[1];
  if (material.kind === 'artwork') {
    const preset = ART_PRESETS.find((a) => a.id === (id as PresetArtId));
    return preset ? <img className="material__art" src={preset.image(PALETTES.vermilion)} alt="" /> : null;
  }
  if (material.kind === 'palette') {
    const p = PALETTES[id as PaletteId];
    return p ? <span className="material__palette" style={{ background: `linear-gradient(135deg, ${p.accent} 0 50%, ${p.deep} 50% 100%)` }} /> : null;
  }
  const face = TYPEFACES[id as TypefaceId];
  return face ? (
    <span className="material__type" style={{ fontFamily: face.family, fontWeight: face.weight }}>
      Aa
    </span>
  ) : null;
}

export default function StorePage({
  user,
  onLogout,
  onWalletChange,
}: {
  user: SessionUser;
  onLogout: () => void;
  onWalletChange: (wallet: Wallet) => void;
}) {
  const [data, setData] = useState<StoreData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const { notify, toastNode } = useToast();

  const load = useCallback(async () => {
    setError('');
    try {
      const result = await api<StoreData>('/store');
      setData(result);
      onWalletChange({ credits: result.credits, owned: result.owned });
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [onWalletChange]);
  useEffect(() => void load(), [load]);

  const apply = (wallet: Wallet) => {
    setData((d) => d && { ...d, ...wallet });
    onWalletChange(wallet);
  };

  const act = async (key: string, path: string, body: unknown, done: string) => {
    setBusy(key);
    try {
      apply(await api<Wallet>(path, { method: 'POST', body }));
      notify(done);
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      setBusy('');
    }
  };

  const groups = useMemo(() => {
    const paid = data?.materials.filter((m) => m.price > 0) ?? [];
    return (['artwork', 'palette', 'typeface'] as const).map((kind) => [kind, paid.filter((m) => m.kind === kind)] as const);
  }, [data]);

  return (
    <PageShell label="Store" user={user} onLogout={onLogout}>
      {error ? (
        <LoadError message={error} onRetry={load} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="stack stack--loose">
          <div className="row row--between">
            <div>
              <span className="eyebrow eyebrow--accent">Cover materials</span>
              <h1 className="shell__title">Store</h1>
              <p className="muted">Buy artwork, palettes, and typefaces to use in the cover studio.</p>
            </div>
            <span className="wallet-pill">
              <Coins size={16} /> {data.credits} credits
            </span>
          </div>

          <section className="card stack">
            <div>
              <strong className="item__title">Add credits</strong>
              <p className="muted">Demo checkout: credits are added without a real payment.</p>
            </div>
            <div className="pack-row">
              {data.packs.map((pack) => (
                <button key={pack.id} type="button" className="btn btn--ghost" disabled={!!busy} onClick={() => void act(pack.id, '/store/credits', { packId: pack.id }, `${pack.credits} credits added`)}>
                  {busy === pack.id ? <LoaderCircle size={15} className="spin" /> : <Coins size={15} />}
                  {pack.credits} credits · {pack.price}
                </button>
              ))}
            </div>
          </section>

          {groups.map(([kind, items]) => (
            <section key={kind} className="stack">
              <h2 className="store-heading">{KIND_LABEL[kind]}</h2>
              <div className="material-grid">
                {items.map((m) => {
                  const owned = data.owned.includes(m.id);
                  const affordable = data.credits >= m.price;
                  return (
                    <article key={m.id} className={`card material${owned ? ' is-owned' : ''}`}>
                      <div className="material__preview">
                        <Preview material={m} />
                      </div>
                      <strong className="item__title">{m.name}</strong>
                      <p className="muted">{m.description}</p>
                      {owned ? (
                        <span className="badge badge--ok">
                          <Check size={11} /> Owned
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--primary btn--small"
                          disabled={!!busy || !affordable}
                          title={affordable ? undefined : 'Not enough credits'}
                          onClick={() => void act(m.id, '/store/purchase', { materialId: m.id }, `${m.name} added to your cover studio`)}
                        >
                          {busy === m.id ? <LoaderCircle size={14} className="spin" /> : null}
                          Buy · {m.price} credits
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          <Notice tone="info">Free materials are always available in the cover studio.</Notice>
        </div>
      )}
      {toastNode}
    </PageShell>
  );
}
