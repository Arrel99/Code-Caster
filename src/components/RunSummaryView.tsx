import { Flag, Home, RotateCcw, Skull, Trophy } from 'lucide-react';
import { sound } from '../audio';
import { getRelic } from '../data/gameData';
import type { RunState } from '../types';

interface RunSummaryViewProps {
  run: RunState;
  victory: boolean;
  surrendered?: boolean;
  onRetry: () => void;
  onBackTitle: () => void;
}

export function RunSummaryView({ run, victory, surrendered, onRetry, onBackTitle }: RunSummaryViewProps) {
  return (
    <main className="screen-fit">
      <section className="px-panel-gold ui-enter-1" style={{ width: '100%', maxWidth: 740, padding: 'clamp(16px, 2.4vh, 26px)', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <img
            src={victory ? './assets/animated/mage_guide.webp' : './assets/animated/boss_dragon.webp'}
            alt={victory ? 'Menang' : 'Kalah'}
            className="pixel vs-float-left"
            style={{ width: 124, height: 124 }}
          />
        </div>

        <span className={`px-badge ${victory ? 'px-badge-emerald' : 'px-badge-crimson'}`} style={{ marginBottom: 8 }}>
          {victory ? (
            <>
              <Trophy size={14} /> PETUALANGAN TAMAT!
            </>
          ) : surrendered ? (
            <>
              <Flag size={14} /> MENYERAH
            </>
          ) : (
            <>
              <Skull size={14} /> DUEL BERAKHIR
            </>
          )}
        </span>

        <h1 className="font-title" style={{ margin: '6px 0 10px', fontSize: '1.25rem', color: victory ? '#ffe08a' : '#ff9ba3' }}>
          {victory
            ? 'MENARA CODE-CASTER TAKLUK!'
            : surrendered
              ? 'PETUALANGAN DIHENTIKAN'
              : 'ENERGI PENYIHIR HABIS'}
        </h1>

        <p style={{ margin: '0 0 20px', fontSize: '0.86rem', color: '#dfd0b4' }}>
          {victory
            ? 'Semua anomali Bubble Sort berhasil ditaklukkan! Coba Mode Endless untuk menantang rekor tertinggimu.'
            : surrendered
              ? `Kamu menyerah di ${run.mode === 'campaign' ? `Babak ${run.stageIndex + 1}` : `Wave ${run.stageIndex + 1}`}. Skor akhir tetap dicatat di Papan Rekor.`
              : `Kamu bertahan sampai ${run.mode === 'campaign' ? `Babak ${run.stageIndex + 1}` : `Wave ${run.stageIndex + 1}`}. Coba kombinasi Relik baru dan maksimalkan Early Exit CRIT!`}
        </p>

        {/* Stats Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            gap: 10,
            marginBottom: 20,
          }}
        >
          <div className="px-panel" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.72rem', color: '#9eb0d6' }}>Skor Akhir</div>
            <div className="font-pixel" style={{ fontSize: '1.15rem', color: '#ffe08a', marginTop: 4 }}>
              {run.score.toLocaleString('id-ID')}
            </div>
          </div>
          <div className="px-panel" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.72rem', color: '#9eb0d6' }}>Boss Kalah</div>
            <div className="font-pixel" style={{ fontSize: '1.15rem', color: '#6ef0be', marginTop: 4 }}>
              {run.bossesDefeated}
            </div>
          </div>
          <div className="px-panel" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.72rem', color: '#9eb0d6' }}>Kombo Tertinggi</div>
            <div className="font-pixel" style={{ fontSize: '1.15rem', color: '#3ae3ff', marginTop: 4 }}>
              x{run.maxCombo}
            </div>
          </div>
          <div className="px-panel" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.72rem', color: '#9eb0d6' }}>Early Exit Crit</div>
            <div className="font-pixel" style={{ fontSize: '1.15rem', color: '#ffe08a', marginTop: 4 }}>
              {run.totalEarlyExits}
            </div>
          </div>
        </div>

        {run.relics.length > 0 && (
          <div style={{ marginBottom: 22 }}>
            <div className="font-pixel" style={{ fontSize: '0.78rem', color: '#9eb0d6', marginBottom: 8 }}>
              Relik yang Dikumpulkan ({run.relics.length})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {run.relics.map((id) => {
                const r = getRelic(id);
                return (
                  <span key={id} className="px-badge px-badge-gold" style={{ padding: '4px 10px' }}>
                    <img src={r.icon} alt={r.name} className="pixel" style={{ width: 20, height: 20 }} />
                    {r.name}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="px-btn px-btn-gold"
            onClick={() => {
              sound.playSfx('card_flip');
              onRetry();
            }}
          >
            <RotateCcw size={16} /> Main Lagi ({run.mode === 'campaign' ? 'Petualangan' : 'Endless'})
          </button>
          <button
            type="button"
            className="px-btn px-btn-ghost"
            onClick={() => {
              sound.playSfx('click');
              onBackTitle();
            }}
          >
            <Home size={16} /> Layar Judul
          </button>
        </div>
      </section>
    </main>
  );
}
