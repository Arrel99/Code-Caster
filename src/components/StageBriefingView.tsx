import { useEffect } from 'react';
import {
  ArrowLeft,
  EyeOff,
  Flame,
  Repeat,
  Save,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import { sound } from '../audio';
import type { BossConfig, GameMode } from '../types';
import { FantasyScroll } from './FantasyScroll';

interface StageBriefingViewProps {
  boss: BossConfig;
  mode: GameMode;
  stageIndex: number;
  playerHp: number;
  playerMaxHp: number;
  relicCount: number;
  hasActiveBattle?: boolean;
  onStartBattle: () => void;
  onOpenFullStudy?: () => void;
  onBackOrSaveQuit: () => void;
}

export function StageBriefingView({
  boss,
  mode,
  stageIndex,
  playerHp,
  playerMaxHp,
  relicCount,
  hasActiveBattle = false,
  onStartBattle,
  onOpenFullStudy,
  onBackOrSaveQuit,
}: StageBriefingViewProps) {
  const needsSave = stageIndex > 0 || hasActiveBattle;
  const maxComparisons = (boss.cardCount * (boss.cardCount - 1)) / 2;

  // Quick Enter shortcut to jump into arena after reading
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        sound.unlock();
        sound.playSfx('card_flip');
        onStartBattle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartBattle]);

  return (
    <main className="screen-fit">
      <FantasyScroll maxWidth={1040}>
        {/* Scroll Header */}
        <div className="scroll-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <img
              src="./assets/animated/icon_scroll.webp"
              alt="Gulungan Materi"
              className="pixel"
              style={{
                width: 'clamp(40px, 5.4vh, 48px)',
                height: 'clamp(40px, 5.4vh, 48px)',
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 3 }}>
                <span className="scroll-badge scroll-badge-teal">
                  {boss.briefing.topicBadge}
                </span>
                <span className="scroll-badge scroll-badge-crimson">
                  {mode === 'campaign'
                    ? `Petualangan • Babak ${boss.stageNumber} / 6`
                    : `Mode Endless • Wave ${boss.stageNumber}`}
                </span>
              </div>
              <h1
                className="font-pixel scroll-title"
                style={{
                  fontSize: 'clamp(0.84rem, 1.65vh, 1.04rem)',
                  lineHeight: 1.35,
                }}
              >
                {boss.briefing.heading}
              </h1>
            </div>
          </div>

          {onOpenFullStudy && (
            <button
              type="button"
              className="px-btn px-btn-ghost px-btn-sm"
              onClick={() => {
                sound.playSfx('click');
                onOpenFullStudy();
              }}
            >
              <img
                src="./assets/illustrations/icon_scroll.png"
                alt=""
                className="pixel"
                style={{ width: 15, height: 15 }}
              />
              3 Gulungan Dasar
            </button>
          )}
        </div>

        {/* Main 2-Column Content inside Parchment */}
        <div className="briefing-grid">
          {/* Left: Parchment Ink Notes & Enchanted Slate Pseudocode */}
          <div
            className="scroll-card"
            style={{
              padding: 'clamp(10px, 1.4vh, 14px)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'clamp(7px, 1.1vh, 11px)',
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: 'clamp(0.76rem, 1.3vh, 0.84rem)',
                color: '#2b170b',
                lineHeight: 1.52,
                fontWeight: 500,
              }}
            >
              {boss.briefing.explanation}
            </p>

            <div>
              <div
                className="font-pixel"
                style={{
                  fontSize: '0.73rem',
                  color: '#7d1b14',
                  marginBottom: 5,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Sparkles size={13} /> Kunci Strategi Babak Ini:
              </div>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  color: '#3a2010',
                  fontSize: 'clamp(0.73rem, 1.25vh, 0.8rem)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                {boss.briefing.keyRules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>

            <div>
              <div
                className="font-pixel"
                style={{ fontSize: '0.71rem', color: '#5c2d0c', marginBottom: 4 }}
              >
                Contoh Trace / Pseudocode:
              </div>
              <pre
                className="code-panel"
                style={{
                  margin: 0,
                  padding: 'clamp(7px, 1.1vh, 11px)',
                  fontSize: 'clamp(0.69rem, 1.16vh, 0.77rem)',
                  color: '#9cf6ff',
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {boss.briefing.exampleCode}
              </pre>
            </div>
          </div>

          {/* Right: Pinned Boss Bounty / Intel Poster */}
          <aside
            className="scroll-intel-card"
            style={{
              padding: 'clamp(9px, 1.3vh, 13px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              textAlign: 'center',
            }}
          >
            <div style={{ width: '100%' }}>
              <span className="px-badge px-badge-crimson" style={{ marginBottom: 5 }}>
                LAWAN BERIKUTNYA
              </span>
              <div
                className="font-pixel"
                style={{ fontSize: '0.82rem', color: '#ff9ba3', lineHeight: 1.35 }}
              >
                {boss.name}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#c9b99a', marginTop: 2 }}>
                {boss.title}
              </div>
            </div>

            <div
              style={{
                width: 'clamp(78px, 11vh, 102px)',
                height: 'clamp(78px, 11vh, 102px)',
                background: 'radial-gradient(circle, rgba(233, 83, 98, 0.22) 0%, rgba(16, 10, 8, 0.92) 72%)',
                border: '2px solid #8b602d',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={boss.sprite}
                alt={boss.name}
                className="pixel"
                style={{ width: '88%', height: '88%', objectFit: 'contain' }}
              />
            </div>

            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                textAlign: 'left',
                fontSize: '0.72rem',
                background: 'rgba(15, 9, 7, 0.85)',
                border: '2px solid #573b1d',
                borderRadius: 5,
                padding: '7px 9px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#c9b99a' }}>HP Boss:</span>
                <strong style={{ color: '#ff9ba3' }}>{boss.maxHp}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#c9b99a' }}>Jumlah Kartu:</span>
                <strong style={{ color: '#ffe28c' }}>
                  {boss.cardCount} (maks {maxComparisons} cek)
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#c9b99a' }}>Arah Urutan:</span>
                <strong style={{ color: boss.direction === 'asc' ? '#3ae3ff' : '#ffe28c' }}>
                  {boss.direction === 'asc' ? 'ASC (Kecil → Besar)' : 'DESC (Besar → Kecil)'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#c9b99a' }}>Serang Boss:</span>
                <strong style={{ color: '#f5ebd2' }}>
                  {boss.attackDmg} DMG / {boss.attackCooldown} aksi
                </strong>
              </div>
            </div>

            {/* Active Mechanics Badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
              {boss.tempRitualEnabled && (
                <span className="px-badge px-badge-gold" style={{ fontSize: '0.64rem' }}>
                  <Flame size={11} /> Ritual TEMP {boss.tempRitualQuota ? `x${boss.tempRitualQuota}` : ''}
                </span>
              )}
              {boss.fogCurseEnabled && (
                <span className="px-badge px-badge-cyan" style={{ fontSize: '0.64rem' }}>
                  <EyeOff size={11} /> Kabut {boss.fogCount ? `x${boss.fogCount}` : 'Aktif'}
                </span>
              )}
              {boss.alternateDirection && (
                <span className="px-badge px-badge-emerald" style={{ fontSize: '0.64rem' }}>
                  <Repeat size={11} /> Arah Berganti
                </span>
              )}
              {!boss.tempRitualEnabled && !boss.fogCurseEnabled && !boss.alternateDirection && (
                <span className="px-badge px-badge-emerald" style={{ fontSize: '0.64rem' }}>
                  <Shield size={11} /> Duel Standar
                </span>
              )}
            </div>

            <div style={{ fontSize: '0.68rem', color: '#c9b99a' }}>
              Statusmu: <strong style={{ color: '#6ef0be' }}>HP {playerHp}/{playerMaxHp}</strong> •{' '}
              <strong style={{ color: '#ffe28c' }}>{relicCount} Relik</strong>
            </div>
          </aside>
        </div>

        {/* Footer Action Bar */}
        <div
          style={{
            marginTop: 'clamp(9px, 1.3vh, 13px)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="px-btn px-btn-ghost px-btn-sm"
            onClick={() => {
              sound.playSfx('click');
              onBackOrSaveQuit();
            }}
          >
            {needsSave ? (
              <>
                <Save size={14} /> Simpan &amp; Kembali
              </>
            ) : (
              <>
                <ArrowLeft size={14} /> Kembali
              </>
            )}
          </button>

          <button
            type="button"
            className="px-btn px-btn-gold"
            onClick={() => {
              sound.unlock();
              sound.playSfx('card_flip');
              onStartBattle();
            }}
          >
            <Swords size={16} />{' '}
            {hasActiveBattle ? 'Lanjutkan Duel [Enter]' : 'Paham! Masuk Arena Duel [Enter]'}
          </button>
        </div>
      </FantasyScroll>
    </main>
  );
}
