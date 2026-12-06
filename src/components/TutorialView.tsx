import { useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FastForward,
  Heart,
  RotateCcw,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { sound } from '../audio';
import type { CardUnit, MonsterKind } from '../types';
import { EmberParticles } from './EmberParticles';

interface TutorialViewProps {
  muted: boolean;
  onToggleMute: () => void;
  onStartAdventure: () => void;
  onBack: () => void;
  onBackTitle: () => void;
}

type TutorialStep = 1 | 2 | 3 | 4 | 5;

const INITIAL_CARDS: CardUnit[] = [
  { id: 'tut_8', value: 8, monster: 'golem' },
  { id: 'tut_3', value: 3, monster: 'slime' },
  { id: 'tut_5', value: 5, monster: 'wisp' },
];

function spriteFor(kind: MonsterKind): string {
  if (kind === 'slime') return './assets/animated/slime_anomaly.webp';
  if (kind === 'wisp') return './assets/animated/wisp_anomaly.webp';
  return './assets/animated/golem_boss.webp';
}

export function TutorialView({
  muted,
  onToggleMute,
  onStartAdventure,
  onBack,
  onBackTitle,
}: TutorialViewProps) {
  const [step, setStep] = useState<TutorialStep>(1);
  const [cards, setCards] = useState<CardUnit[]>(INITIAL_CARDS);
  const [lockedFrom, setLockedFrom] = useState<number>(3);
  const [swappedInPass, setSwappedInPass] = useState<boolean>(false);
  const [dummyHp, setDummyHp] = useState<number>(120);
  const [mana, setMana] = useState<number>(1);
  const [swapFlashIdx, setSwapFlashIdx] = useState<[number, number] | null>(null);
  const [bossHit, setBossHit] = useState<boolean>(false);
  const [popText, setPopText] = useState<{ id: number; text: string; tone: 'dmg' | 'crit' } | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);

  const activeJ = step === 1 ? 0 : step === 2 ? 1 : step === 3 ? 0 : -1;

  const triggerHit = (text: string, tone: 'dmg' | 'crit') => {
    setBossHit(true);
    setPopText({ id: Date.now(), text, tone });
    window.setTimeout(() => setBossHit(false), 360);
    window.setTimeout(() => setPopText(null), 850);
  };

  const resetTutorial = () => {
    sound.playSfx('card_flip');
    setStep(1);
    setCards(INITIAL_CARDS);
    setLockedFrom(3);
    setSwappedInPass(false);
    setDummyHp(120);
    setMana(1);
    setSwapFlashIdx(null);
    setHintError(null);
    setPopText(null);
  };

  const handleSwapClick = () => {
    sound.unlock();
    if (step === 1) {
      sound.playSfx('swap');
      setHintError(null);
      setCards((prev) => [prev[1], prev[0], prev[2]]);
      setSwapFlashIdx([0, 1]);
      window.setTimeout(() => setSwapFlashIdx(null), 410);
      setSwappedInPass(true);
      setMana(2);
      setDummyHp(105);
      triggerHit('-15 DMG', 'dmg');
      setStep(2);
      return;
    }

    if (step === 2) {
      sound.playSfx('swap');
      setHintError(null);
      setCards((prev) => [prev[0], prev[2], prev[1]]);
      setSwapFlashIdx([1, 2]);
      window.setTimeout(() => setSwapFlashIdx(null), 410);
      window.setTimeout(() => sound.playSfx('pass_lock'), 180);
      setLockedFrom(2);
      setSwappedInPass(false); // Pass 2 starts with swapped = SALAH
      setMana(3);
      setDummyHp(70);
      triggerHit('-35 BURST!', 'dmg');
      setStep(3);
      return;
    }

    if (step === 3) {
      sound.playSfx('error');
      setHintError('Belum tepat! Kartu kiri (3) lebih kecil dari kanan (5), jadi sudah benar — pilih TETAP [D].');
    }
  };

  const handleKeepClick = () => {
    sound.unlock();
    if (step === 1 || step === 2) {
      sound.playSfx('error');
      const pair = step === 1 ? '8 > 3' : '8 > 5';
      setHintError(`Belum tepat! Pada Ascending (kecil → besar), karena ${pair}, kartu harus ditukar — klik TUKAR [A].`);
      return;
    }

    if (step === 3) {
      sound.playSfx('pass_lock');
      setHintError(null);
      setLockedFrom(1);
      setMana(4);
      setStep(4);
    }
  };

  const handleEarlyExitClick = () => {
    sound.unlock();
    if (step !== 4) return;
    sound.playSfx('early_exit');
    window.setTimeout(() => sound.playSfx('victory'), 240);
    setHintError(null);
    setLockedFrom(0);
    setDummyHp(0);
    triggerHit('-75 CRIT!', 'crit');
    window.setTimeout(() => setStep(5), 680);
  };

  // Keyboard shortcuts match real BattleView controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (step === 1 || step === 2 || step === 3) {
        if (k === 'a' || k === 'arrowleft') handleSwapClick();
        else if (k === 'd' || k === 'arrowright') handleKeepClick();
      } else if (step === 4) {
        if (k === 'a' || k === ' ' || k === 'enter') {
          e.preventDefault();
          handleEarlyExitClick();
        }
      } else if (step === 5 && k === 'enter' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        sound.playSfx('card_flip');
        onStartAdventure();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const stepPrompt =
    step === 1
      ? 'Langkah 1: Aturan ASCENDING (Kecil → Besar). Kartu KIRI [0] = 8 lebih besar dari KANAN [1] = 3. Klik TUKAR [A] untuk menukarnya!'
      : step === 2
        ? 'Langkah 2: Bagus! Sekarang KIRI [1] = 8 vs KANAN [2] = 5. Karena 8 > 5, klik TUKAR [A] lagi untuk mengunci kartu terbesar & memicu Bubble Burst!'
        : step === 3
          ? 'Langkah 3: Kartu [8] sudah terkunci di kanan! Di Pass 2, cek KIRI [0] = 3 vs KANAN [1] = 5. Karena 3 < 5 sudah urut, klik TETAP [D].'
          : step === 4
            ? 'Langkah 4: Pass 2 selesai tanpa 1 pun pertukaran (swapped = SALAH)! Klik EARLY EXIT CRIT untuk serangan kritis 2.5× Damage!'
            : 'Latihan Tuntas! Kamu sudah menguasai alur dasar duel Bubble Sort.';

  return (
    <main className="battle-viewport">
      {/* Compact Tutorial Header */}
      <section className="px-panel ui-enter-1" style={{ padding: '7px 12px', flexShrink: 0 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="px-badge px-badge-gold">
              <Sparkles size={12} /> TUTORIAL INTERAKTIF • {step}/5
            </span>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  style={{
                    width: 18,
                    height: 7,
                    borderRadius: 2,
                    border: '1px solid #4c341d',
                    background: n < step ? '#38b586' : n === step ? '#ead094' : '#261a14',
                    transition: 'background 200ms ease',
                  }}
                />
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="px-btn px-btn-ghost px-btn-sm"
              style={{ padding: '4px 9px', fontSize: '0.68rem' }}
              onClick={() => {
                sound.playSfx('click');
                onBack();
              }}
            >
              <ArrowLeft size={12} /> Kembali
            </button>
            {step < 5 && (
              <button
                type="button"
                className="px-btn px-btn-cyan px-btn-sm"
                style={{ padding: '4px 9px', fontSize: '0.68rem' }}
                onClick={() => {
                  sound.playSfx('card_flip');
                  onStartAdventure();
                }}
              >
                Lewati Tutorial <FastForward size={12} />
              </button>
            )}
            <button
              type="button"
              className="px-btn px-btn-ghost px-btn-sm"
              style={{ padding: '4px 8px', fontSize: '0.68rem' }}
              onClick={onToggleMute}
              title={muted ? 'Nyalakan Audio' : 'Bisukan Audio'}
            >
              {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
          </div>
        </div>
      </section>

      {step < 5 ? (
        <>
          {/* Mini Combat HUD */}
          <section className="battle-hud ui-enter-1">
            <div className="px-panel combatant-card">
              <img src="./assets/animated/mage_guide.webp" alt="Code-Caster" className="pixel combatant-avatar" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="font-pixel" style={{ color: '#ead094', fontSize: '0.78rem' }}>
                  Code-Caster (Latihan)
                </div>
                <div className="bar-track" style={{ marginTop: 4 }}>
                  <div className="bar-fill bar-hp" style={{ width: '100%' }} />
                  <span className="bar-text"><Heart size={10} /> 100 / 100</span>
                </div>
                <div className="bar-track" style={{ marginTop: 4, height: 14 }}>
                  <div className="bar-fill bar-mana" style={{ width: `${(mana / 8) * 100}%` }} />
                  <span className="bar-text" style={{ fontSize: '0.62rem' }}><Zap size={10} /> Mana {mana}/8</span>
                </div>
              </div>
            </div>

            <div className="px-panel-gold battle-center-pill">
              <div className="font-pixel" style={{ fontSize: '0.7rem', color: '#ead094' }}>
                ARENA LATIHAN
              </div>
              <div style={{ display: 'flex', gap: 5, marginTop: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                <span className="px-badge" style={{ padding: '1px 7px', fontSize: '0.65rem' }}>
                  Pass {step <= 2 ? 1 : 2}/2
                </span>
                <span
                  className={`px-badge ${swappedInPass ? 'px-badge-gold' : 'px-badge-emerald'}`}
                  style={{ padding: '1px 7px', fontSize: '0.65rem' }}
                >
                  swapped: {swappedInPass ? 'BENAR' : 'SALAH'}
                </span>
              </div>
            </div>

            <div className={`px-panel combatant-card ${bossHit ? 'shake-hit boss-flash' : ''}`}>
              <div className="pop-layer">
                {popText && (
                  <span key={popText.id} className={`floating-pop pop-${popText.tone}`}>
                    {popText.text}
                  </span>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="font-pixel" style={{ color: '#f4adb4', fontSize: '0.78rem' }}>
                  Slime Boneka Latihan
                </div>
                <div className="bar-track" style={{ marginTop: 4 }}>
                  <div className="bar-fill bar-boss" style={{ width: `${(dummyHp / 120) * 100}%` }} />
                  <span className="bar-text">{dummyHp} / 120 HP</span>
                </div>
              </div>
              <img src="./assets/animated/slime_anomaly.webp" alt="Slime Latihan" className="pixel combatant-avatar" />
            </div>
          </section>

          {/* Playable Mini Arena Tabletop */}
          <section
            className="px-panel-gold arena-board ui-enter-2"
            style={{
              backgroundImage:
                "radial-gradient(circle at 50% 46%, rgba(16, 22, 42, 0.34), rgba(8, 10, 20, 0.80)), url('./assets/animated/bg_arena.webp')",
            }}
          >
            <EmberParticles />

            {/* Guided Mentor Instruction Strip */}
            <div
              className={`mentor-box ${hintError ? 'error' : 'success'}`}
              style={{ position: 'relative', zIndex: 2, padding: '7px 12px', flexShrink: 0 }}
            >
              <img
                src="./assets/animated/mage_guide.webp"
                alt="Mentor"
                className="pixel"
                style={{ width: 38, height: 38, flexShrink: 0 }}
              />
              <div style={{ fontSize: 'clamp(0.75rem, 1.3vh, 0.84rem)', color: hintError ? '#f4adb4' : '#f2e7ce' }}>
                <strong style={{ color: hintError ? '#ff9ba3' : '#ead094' }}>
                  {hintError ? 'Coba lagi: ' : 'Panduan Mentor: '}
                </strong>
                {hintError || stepPrompt}
              </div>
            </div>

            {/* 3 Interactive Cards */}
            <div
              className="cards-stage"
              style={{ position: 'relative', zIndex: 2, '--card-count': 3 } as CSSProperties}
            >
              {cards.map((card, idx) => {
                const isLeft = activeJ === idx;
                const isRight = activeJ >= 0 && activeJ + 1 === idx;
                const isLocked = idx >= lockedFrom;
                const isSwapFromRight = swapFlashIdx !== null && swapFlashIdx[0] === idx;
                const isSwapFromLeft = swapFlashIdx !== null && swapFlashIdx[1] === idx;

                return (
                  <div key={card.id} className={`card-slot ${isLeft || isRight ? 'slot-active' : ''}`}>
                    {isLeft ? (
                      <span className="px-badge px-badge-gold card-slot-tag" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                        KIRI [{idx}]
                      </span>
                    ) : isRight ? (
                      <span className="px-badge px-badge-cyan card-slot-tag" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                        KANAN [{idx}]
                      </span>
                    ) : (
                      <span style={{ height: 19 }} />
                    )}

                    <div
                      className={`tcg-card ${isLeft ? 'active-left' : ''} ${isRight ? 'active-right' : ''} ${isLocked ? 'locked' : ''} ${isSwapFromRight ? 'swap-from-right' : ''} ${isSwapFromLeft ? 'swap-from-left' : ''}`}
                    >
                      {isLocked && (
                        <img src="./assets/animated/card_spell_seal.webp" alt="Terkunci" className="seal-stamp pixel" />
                      )}
                      <img src="./assets/animated/card_front_frame.webp" alt="Bingkai" className="tcg-card-frame pixel" />
                      <div className="tcg-card-window">
                        <img src={spriteFor(card.monster)} alt={card.monster} className="tcg-card-sprite pixel" />
                      </div>
                      <div className="tcg-card-ribbon">{card.value}</div>
                    </div>

                    <span className={`index-pill ${isLeft ? 'ptr-j' : isRight ? 'ptr-j1' : ''}`}>
                      [{idx}]
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Guided Spell Hand */}
            <div className="battle-command-dock">
              {step <= 3 ? (
                <div className="spell-hand">
                  <button
                    type="button"
                    className={`spell-card-btn ${step === 1 || step === 2 ? 'highlight-glow' : ''}`}
                    onClick={handleSwapClick}
                  >
                    <img src="./assets/animated/card_spell_swap.webp" alt="Tukar" className="pixel" />
                    <div>
                      <div className="font-pixel" style={{ color: '#ead094', fontSize: '0.84rem' }}>
                        TUKAR [A]
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#c2b092' }}>
                        {step === 1 || step === 2 ? '← Klik tombol ini!' : 'Tukar 2 kartu aktif'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`spell-card-btn ${step === 3 ? 'highlight-glow' : ''}`}
                    onClick={handleKeepClick}
                  >
                    <img src="./assets/animated/card_spell_seal.webp" alt="Tetap" className="pixel" />
                    <div>
                      <div className="font-pixel" style={{ color: '#8ee6c2', fontSize: '0.84rem' }}>
                        TETAP [D]
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#c2b092' }}>
                        {step === 3 ? '← Klik tombol ini!' : 'Pertahankan posisi'}
                      </div>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="spell-hand">
                  <button
                    type="button"
                    className="spell-card-btn highlight-glow"
                    onClick={handleEarlyExitClick}
                  >
                    <img src="./assets/animated/card_spell_seal.webp" alt="Early Exit" className="pixel" />
                    <div>
                      <div className="font-pixel" style={{ color: '#8ee6c2', fontSize: '0.86rem' }}>
                        EARLY EXIT CRIT! [A]
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#f2e7ce' }}>
                        swapped = SALAH → hantam 2.5× Damage!
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      ) : (
        /* Step 5: Complete Visual Reference & Ready to Play */
        <section
          className="px-panel-gold ui-enter-1"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: 'clamp(14px, 2vh, 22px)',
            gap: 12,
            overflowY: 'auto',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <span className="px-badge px-badge-emerald" style={{ marginBottom: 6 }}>
              <CheckCircle2 size={14} /> TUTORIAL SELESAI!
            </span>
            <h1 className="font-pixel" style={{ margin: '4px 0 4px', fontSize: 'clamp(0.96rem, 1.9vh, 1.2rem)', color: '#ead094' }}>
              Bekal Tambahan di Arena Duel
            </h1>
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#c2b092' }}>
              Selain Tukar, Tetap, dan Early Exit, kamu akan menemui mekanik tambahan ini seiring babak meningkat:
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 12,
            }}
          >
            <div className="px-panel-inset" style={{ padding: 12, display: 'flex', gap: 11, alignItems: 'center' }}>
              <img src="./assets/animated/temp_chalice.webp" alt="Cawan TEMP" className="pixel" style={{ width: 52, height: 52, flexShrink: 0 }} />
              <div>
                <div className="font-pixel" style={{ color: '#ead094', fontSize: '0.78rem', marginBottom: 3 }}>
                  Ritual Cawan TEMP (Babak 3+)
                </div>
                <div style={{ fontSize: '0.74rem', color: '#d8c8ab', lineHeight: 1.45 }}>
                  Klik urutan <code>[1] temp = kiri</code> → <code>[2] kiri = kanan</code> → <code>[3] kanan = temp</code> untuk bonus <strong>+8 Perisai &amp; +2 Mana</strong>.
                </div>
              </div>
            </div>

            <div className="px-panel-inset" style={{ padding: 12, display: 'flex', gap: 11, alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                <img src="./assets/animated/skill_shield.webp" alt="Perisai" className="pixel" style={{ width: 32, height: 32 }} />
                <img src="./assets/animated/skill_oracle.webp" alt="Oracle" className="pixel" style={{ width: 32, height: 32 }} />
                <img src="./assets/animated/skill_blast.webp" alt="Ledakan" className="pixel" style={{ width: 32, height: 32 }} />
              </div>
              <div>
                <div className="font-pixel" style={{ color: '#6ed4e6', fontSize: '0.78rem', marginBottom: 3 }}>
                  3 Mantra Mana ([1][2][3])
                </div>
                <div style={{ fontSize: '0.74rem', color: '#d8c8ab', lineHeight: 1.45 }}>
                  <strong>[1] Perisai</strong> (+18🛡️), <strong>[2] Oracle</strong> (buka kabut &amp; jawaban pasti), <strong>[3] Ledakan</strong> (32 DMG + 14 HP).
                </div>
              </div>
            </div>

            <div className="px-panel-inset" style={{ padding: 12, display: 'flex', gap: 11, alignItems: 'center' }}>
              <img src="./assets/animated/campfire_rest.webp" alt="Relik & Api Unggun" className="pixel" style={{ width: 52, height: 52, flexShrink: 0 }} />
              <div>
                <div className="font-pixel" style={{ color: '#8ee6c2', fontSize: '0.78rem', marginBottom: 3 }}>
                  Relik &amp; Api Unggun
                </div>
                <div style={{ fontSize: '0.74rem', color: '#d8c8ab', lineHeight: 1.45 }}>
                  Setiap mengalahkan Boss, pilih <strong>1 dari 3 Relik pasif</strong> penguat kombo atau istirahat di Api Unggun (+35 HP).
                </div>
              </div>
            </div>

            <div className="px-panel-inset" style={{ padding: 12, display: 'flex', gap: 11, alignItems: 'center' }}>
              <img src="./assets/animated/icon_scroll.webp" alt="Materi & Simpan" className="pixel" style={{ width: 52, height: 52, flexShrink: 0 }} />
              <div>
                <div className="font-pixel" style={{ color: '#ead094', fontSize: '0.78rem', marginBottom: 3 }}>
                  Gulungan Materi &amp; Save &amp; Quit
                </div>
                <div style={{ fontSize: '0.74rem', color: '#d8c8ab', lineHeight: 1.45 }}>
                  Kapan saja butuh pengingat di tengah duel, klik <strong>← Materi</strong> tanpa kehilangan progres, atau <strong>Save &amp; Quit</strong> untuk lanjut nanti.
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="px-btn px-btn-ghost px-btn-sm" onClick={resetTutorial}>
                <RotateCcw size={14} /> Ulang Tutorial
              </button>
              <button
                type="button"
                className="px-btn px-btn-ghost px-btn-sm"
                onClick={() => {
                  sound.playSfx('click');
                  onBackTitle();
                }}
              >
                <ArrowLeft size={14} /> Layar Judul
              </button>
            </div>

            <button
              type="button"
              className="px-btn px-btn-gold"
              onClick={() => {
                sound.playSfx('card_flip');
                onStartAdventure();
              }}
            >
              <Swords size={16} /> Siap! Mulai Petualangan (Babak 1)
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
