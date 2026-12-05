import { useEffect, useMemo, useState } from 'react';
import { Flag, Heart, Save, Sparkles } from 'lucide-react';
import { sound } from '../audio';
import { getRelic, pickRelicChoices } from '../data/gameData';
import type { RelicDef, RelicId } from '../types';

interface RelicDraftViewProps {
  clearedStageTitle: string;
  playerHp: number;
  playerMaxHp: number;
  ownedRelics: RelicId[];
  score: number;
  initialChoiceIds?: RelicId[];
  onAutoSave: (choiceIds: RelicId[]) => void;
  onPickRelic: (relic: RelicDef) => void;
  onRestHeal: () => void;
  onSaveAndQuit: (choiceIds: RelicId[]) => void;
  onSurrender: () => void;
}

export function RelicDraftView({
  clearedStageTitle,
  playerHp,
  playerMaxHp,
  ownedRelics,
  score,
  initialChoiceIds,
  onAutoSave,
  onPickRelic,
  onRestHeal,
  onSaveAndQuit,
  onSurrender,
}: RelicDraftViewProps) {
  const [showSurrender, setShowSurrender] = useState(false);

  const choices = useMemo(() => {
    if (initialChoiceIds && initialChoiceIds.length > 0) {
      return initialChoiceIds.map((id) => getRelic(id));
    }
    return pickRelicChoices(ownedRelics, 3);
  }, [ownedRelics, initialChoiceIds]);

  useEffect(() => {
    onAutoSave(choices.map((c) => c.id));
  }, [choices]);

  const rarityColor = (r: RelicDef['rarity']) => {
    if (r === 'Epik') return 'px-badge-gold';
    if (r === 'Langka') return 'px-badge-cyan';
    return 'px-badge-emerald';
  };

  return (
    <main className="screen-fit">
      <section className="px-panel-gold" style={{ width: '100%', maxWidth: 960, padding: 'clamp(14px, 2.2vh, 22px)', textAlign: 'center' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <span className="px-badge px-badge-emerald">MENANG! • {clearedStageTitle}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="px-btn px-btn-cyan px-btn-sm"
              onClick={() => {
                sound.playSfx('click');
                onSaveAndQuit(choices.map((c) => c.id));
              }}
            >
              <Save size={14} /> Save &amp; Quit
            </button>
            <button
              type="button"
              className="px-btn px-btn-crimson px-btn-sm"
              onClick={() => {
                sound.playSfx('click');
                setShowSurrender(true);
              }}
            >
              <Flag size={14} /> Menyerah
            </button>
          </div>
        </div>

        <h1 className="font-pixel" style={{ margin: '0 0 6px', fontSize: '1.2rem', color: '#ffe28c' }}>
          Pilih 1 Kartu Relik Penguat
        </h1>
        <p style={{ margin: '0 0 18px', fontSize: '0.84rem', color: '#dfd0b4' }}>
          HP saat ini: <strong>{playerHp}/{playerMaxHp}</strong> • Skor:{' '}
          <strong>{score.toLocaleString('id-ID')}</strong>. Relik yang dipilih aktif sepanjang sisa petualangan!
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 16,
            marginBottom: 20,
          }}
        >
          {choices.map((relic) => (
            <button
              key={relic.id}
              type="button"
              className="relic-draft-card"
              onClick={() => {
                sound.playSfx('early_exit');
                onPickRelic(relic);
              }}
            >
              <span className={`px-badge ${rarityColor(relic.rarity)}`}>{relic.rarity}</span>
              <img
                src={relic.icon}
                alt={relic.name}
                className="pixel"
                style={{ width: 88, height: 88, margin: '6px 0' }}
              />
              <div className="font-pixel" style={{ fontSize: '0.92rem', color: '#ffe28c' }}>
                {relic.name}
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#dfd0b4', lineHeight: 1.5 }}>
                {relic.description}
              </p>
              <span className="px-btn px-btn-gold px-btn-sm" style={{ marginTop: 'auto', width: '100%' }}>
                <Sparkles size={14} /> Ambil Relik
              </span>
            </button>
          ))}
        </div>

        <div
          style={{
            borderTop: '2px solid #6b4b26',
            paddingTop: 16,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
          }}
        >
          <img
            src="./assets/animated/campfire_rest.webp"
            alt="Api Unggun"
            className="pixel"
            style={{ width: 62, height: 62 }}
          />
          <button
            type="button"
            className="px-btn px-btn-emerald"
            onClick={() => {
              sound.playSfx('temp_store');
              onRestHeal();
            }}
          >
            <Heart size={16} /> Lewati Relik &amp; Istirahat di Api Unggun (+35 HP)
          </button>
        </div>
      </section>

      {showSurrender && (
        <div className="modal-backdrop" onClick={() => setShowSurrender(false)}>
          <div
            className="px-panel-gold modal-box"
            style={{ maxWidth: 420, textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-pixel" style={{ margin: '0 0 8px', color: '#ff9ba3', fontSize: '1rem' }}>
              Yakin Ingin Menyerah?
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '0.83rem', color: '#dfd0b4' }}>
              Skor dan progres sampai babak ini tetap masuk Papan Rekor, lalu run berakhir.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button
                type="button"
                className="px-btn px-btn-ghost px-btn-sm"
                onClick={() => setShowSurrender(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-btn px-btn-crimson px-btn-sm"
                onClick={() => {
                  sound.playSfx('error');
                  setShowSurrender(false);
                  onSurrender();
                }}
              >
                <Flag size={14} /> Ya, Menyerah
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
