import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Flame,
  Globe,
  Infinity as InfinityIcon,
  Lock,
  LogIn,
  LogOut,
  Play,
  RefreshCw,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  apiGetLeaderboard,
  apiLogin,
  apiRegister,
  type AuthUser,
  type GlobalLeaderboardEntry,
} from '../api';
import { sound } from '../audio';
import { RELICS } from '../data/gameData';
import { loadHighScores, type PlayerStats, type SavedRunsMap } from '../storage';
import type { GameMode } from '../types';
import { EmberParticles } from './EmberParticles';

interface TitleViewProps {
  user: AuthUser | null;
  serverOnline: boolean;
  stats: PlayerStats;
  materiCompleted: boolean;
  savedRuns: SavedRunsMap;
  leaderboardVersion: number;
  muted: boolean;
  onToggleMute: () => void;
  onAuthSuccess: (user: AuthUser, savedRuns: SavedRunsMap) => void;
  onLogout: () => void;
  onOpenStudy: () => void;
  onOpenTutorial: () => void;
  onResumeSaved: (mode: GameMode) => void;
  onStartRun: (mode: GameMode) => void;
}

export function TitleView({
  user,
  serverOnline,
  stats,
  materiCompleted,
  savedRuns,
  leaderboardVersion,
  muted,
  onToggleMute,
  onAuthSuccess,
  onLogout,
  onOpenStudy,
  onOpenTutorial,
  onResumeSaved,
  onStartRun,
}: TitleViewProps) {
  const [showGuide, setShowGuide] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Global vs Local Leaderboard tabs
  const [lbTab, setLbTab] = useState<'global_all' | 'global_campaign' | 'global_endless' | 'local'>(
    serverOnline ? 'global_all' : 'local'
  );
  const [globalEntries, setGlobalEntries] = useState<GlobalLeaderboardEntry[]>([]);
  const [totalPlayers, setTotalPlayers] = useState<number>(0);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbRefreshTick, setLbRefreshTick] = useState(0);

  const localScores = loadHighScores();
  const savedCampaign = savedRuns.campaign;
  const savedEndless = savedRuns.endless;

  useEffect(() => {
    if (!serverOnline || !lbTab.startsWith('global_')) return;
    let active = true;
    const mode =
      lbTab === 'global_campaign'
        ? 'campaign'
        : lbTab === 'global_endless'
          ? 'endless'
          : 'all';
    setLbLoading(true);
    void apiGetLeaderboard(mode, 200).then((res) => {
      if (!active) return;
      if (res.ok) {
        setGlobalEntries(res.data.entries);
        setTotalPlayers(res.data.totalPlayers ?? res.data.entries.length);
      }
      setLbLoading(false);
    });
    return () => {
      active = false;
    };
  }, [serverOnline, lbTab, user, leaderboardVersion, lbRefreshTick]);

  useEffect(() => {
    if (serverOnline) setLbTab('global_all');
  }, [serverOnline]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    sound.unlock();
    setAuthError('');
    setAuthBusy(true);
    const res =
      authTab === 'login'
        ? await apiLogin(username, password)
        : await apiRegister({
            username,
            displayName: displayName.trim() || username.trim(),
            password,
            materiCompleted: false,
          });
    setAuthBusy(false);

    if (!res.ok) {
      sound.playSfx('error');
      setAuthError(res.error);
      return;
    }

    sound.playSfx('victory');
    onAuthSuccess(res.data.user, res.data.savedRuns);
    setShowAuthModal(false);
    setPassword('');
  };

  return (
    <div className="login-shell">
      <div style={{ width: '100%', maxWidth: 1080, display: 'flex', flexDirection: 'column', gap: 'clamp(10px, 1.4vh, 16px)' }}>
        {/* Account & Cloud Status Bar */}
        <div
          className="px-panel ui-enter-1"
          style={{
            width: '100%',
            padding: '8px 14px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {user ? (
              <span className="px-badge px-badge-gold">
                Akun: {user.displayName} (@{user.username})
              </span>
            ) : (
              <span style={{ fontSize: '0.78rem', color: '#c9b99a' }}>
                Bermain sebagai <strong>Tamu</strong> — masuk akun untuk menyimpan progres &amp; Leaderboard Global.
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {user ? (
              <button
                type="button"
                className="px-btn px-btn-crimson px-btn-sm"
                onClick={() => {
                  sound.playSfx('click');
                  onLogout();
                }}
              >
                <LogOut size={13} /> Keluar Akun
              </button>
            ) : (
              <button
                type="button"
                className="px-btn px-btn-cyan px-btn-sm"
                disabled={!serverOnline}
                onClick={() => {
                  sound.unlock();
                  sound.playSfx('click');
                  setAuthError('');
                  setAuthTab('login');
                  setShowAuthModal(true);
                }}
              >
                <LogIn size={13} /> Masuk / Daftar Akun
              </button>
            )}

            <button
              type="button"
              className="px-btn px-btn-ghost px-btn-sm"
              onClick={onToggleMute}
              title={muted ? 'Nyalakan Audio' : 'Bisukan Audio'}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              {muted ? 'Mati' : 'BGM/SFX'}
            </button>
          </div>
        </div>

        {/* Main Hero Card */}
        <section
          className="px-panel-gold hero-banner ui-enter-2"
          style={{
            padding: 'clamp(14px, 2vh, 22px)',
            backgroundImage:
              "linear-gradient(180deg, rgba(22, 13, 10, 0.56) 0%, rgba(16, 10, 8, 0.90) 100%), url('./assets/animated/bg_arena.webp')",
          }}
        >
          <EmberParticles />
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.28fr) minmax(260px, 0.88fr)',
              gap: 20,
              alignItems: 'center',
            }}
            className="title-hero-grid"
          >
            <div>
              {user && stats.campaignCleared && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                  <span className="px-badge px-badge-emerald">JUARA MENARA</span>
                </div>
              )}

              <h1
                className="font-title"
                style={{
                  fontSize: 'clamp(1.15rem, 2.5vh, 1.55rem)',
                  lineHeight: 1.45,
                  color: '#ffe28c',
                  margin: '0 0 10px',
                  textShadow: '0 4px 0 #070a14',
                }}
              >
                CODE-CASTER:
                <br />
                BUBBLE DUEL
              </h1>

              <p style={{ color: '#f5ebd2', margin: '0 0 14px', fontSize: '0.84rem', maxWidth: 530 }}>
                Urutkan kartu anomali memakai <strong>Bubble Sort</strong> untuk memicu{' '}
                <strong>Bubble Burst</strong>, kumpulkan <strong>Mana &amp; Kombo</strong>, jalankan{' '}
                <strong>Ritual Cawan TEMP</strong>, lepaskan <strong>Early Exit CRIT</strong>, dan
                rakit kombinasi <strong>Relik</strong> untuk menumbangkan Boss.
              </p>

              {!materiCompleted && (
                <div
                  className="px-badge px-badge-gold"
                  style={{ marginBottom: 12, padding: '6px 10px', fontSize: '0.75rem' }}
                >
                  <Lock size={13} /> Selesaikan 3 Gulungan Materi dulu untuk membuka Petualangan &amp; Endless!
                </div>
              )}

              {(savedCampaign || savedEndless) && materiCompleted && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 12 }}>
                  {savedCampaign && (
                    <div
                      style={{
                        padding: '7px 11px',
                        background: 'rgba(18, 42, 34, 0.92)',
                        border: '2px solid #34d399',
                        borderRadius: 6,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div className="font-pixel" style={{ color: '#7df5c7', fontSize: '0.76rem' }}>
                          Simpanan Petualangan • Babak {savedCampaign.run.stageIndex + 1}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#dfd0b4' }}>
                          HP {savedCampaign.battleSnapshot?.hp ?? savedCampaign.run.playerHp}/
                          {savedCampaign.run.playerMaxHp} • Skor{' '}
                          {(
                            savedCampaign.run.score +
                            (savedCampaign.battleSnapshot?.scoreGained ?? 0)
                          ).toLocaleString('id-ID')}{' '}
                          • {savedCampaign.run.relics.length} Relik
                        </div>
                      </div>
                      <button
                        type="button"
                        className="px-btn px-btn-emerald px-btn-sm"
                        onClick={() => {
                          sound.unlock();
                          sound.playSfx('card_flip');
                          onResumeSaved('campaign');
                        }}
                      >
                        <Play size={13} /> Lanjutkan
                      </button>
                    </div>
                  )}

                  {savedEndless && (
                    <div
                      style={{
                        padding: '7px 11px',
                        background: 'rgba(15, 36, 48, 0.92)',
                        border: '2px solid #3ae3ff',
                        borderRadius: 6,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div className="font-pixel" style={{ color: '#7eeeff', fontSize: '0.76rem' }}>
                          Simpanan Endless • Wave {savedEndless.run.stageIndex + 1}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#dfd0b4' }}>
                          HP {savedEndless.battleSnapshot?.hp ?? savedEndless.run.playerHp}/
                          {savedEndless.run.playerMaxHp} • Skor{' '}
                          {(
                            savedEndless.run.score +
                            (savedEndless.battleSnapshot?.scoreGained ?? 0)
                          ).toLocaleString('id-ID')}{' '}
                          • {savedEndless.run.relics.length} Relik
                        </div>
                      </div>
                      <button
                        type="button"
                        className="px-btn px-btn-cyan px-btn-sm"
                        onClick={() => {
                          sound.unlock();
                          sound.playSfx('card_flip');
                          onResumeSaved('endless');
                        }}
                      >
                        <Play size={13} /> Lanjutkan
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9 }}>
                <button
                  type="button"
                  className={materiCompleted ? 'px-btn px-btn-emerald px-btn-sm' : 'px-btn px-btn-emerald'}
                  onClick={() => {
                    sound.unlock();
                    sound.playSfx('card_flip');
                    onOpenStudy();
                  }}
                >
                  <img
                    src="./assets/animated/icon_scroll.webp"
                    alt=""
                    className="pixel"
                    style={{ width: 20, height: 20 }}
                  />
                  {materiCompleted ? 'Materi Bubble Sort (3 Gulungan)' : 'Belajar Materi Dulu (3 Gulungan)'}
                  {materiCompleted && <CheckCircle2 size={14} />}
                </button>

                <button
                  type="button"
                  className="px-btn px-btn-gold"
                  disabled={!materiCompleted}
                  onClick={() => {
                    sound.unlock();
                    if (
                      savedCampaign &&
                      !window.confirm('Memulai Petualangan baru akan mengganti simpanan Petualangan sebelumnya. Lanjutkan?')
                    ) {
                      return;
                    }
                    sound.playSfx('card_flip');
                    onStartRun('campaign');
                  }}
                >
                  {materiCompleted ? <Swords size={16} /> : <Lock size={15} />}{' '}
                  {savedCampaign ? 'Petualangan Baru' : 'Petualangan (6 Babak)'}
                </button>

                <button
                  type="button"
                  className="px-btn px-btn-cyan"
                  disabled={!materiCompleted}
                  onClick={() => {
                    sound.unlock();
                    if (
                      savedEndless &&
                      !window.confirm('Memulai Mode Endless baru akan mengganti simpanan Endless sebelumnya. Lanjutkan?')
                    ) {
                      return;
                    }
                    sound.playSfx('card_flip');
                    onStartRun('endless');
                  }}
                >
                  {materiCompleted ? <InfinityIcon size={16} /> : <Lock size={15} />}{' '}
                  {savedEndless ? 'Endless Baru' : 'Mode Endless'}
                </button>

                <button
                  type="button"
                  className="px-btn px-btn-ghost px-btn-sm"
                  onClick={() => {
                    sound.unlock();
                    sound.playSfx('card_flip');
                    onOpenTutorial();
                  }}
                >
                  <Sparkles size={14} /> Tutorial
                </button>

                <button
                  type="button"
                  className="px-btn px-btn-ghost px-btn-sm"
                  onClick={() => {
                    sound.unlock();
                    sound.playSfx('click');
                    setShowGuide(true);
                  }}
                >
                  Daftar Relik
                </button>
              </div>
              {materiCompleted && (
                <div style={{ marginTop: 8, fontSize: '0.73rem', color: '#c9b99a' }}>
                  Gulungan materi singkat tetap ditampilkan otomatis sebelum memasuki tiap babak duel.
                </div>
              )}
            </div>

            {/* Visual Versus Showcase */}
            <div
              className="px-panel-inset"
              style={{
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', width: '100%', padding: '8px 0' }}>
                <img src="./assets/animated/mage_guide.webp" alt="Code-Caster" className="pixel vs-float-left" style={{ width: 112, height: 112 }} />
                <span className="font-title vs-pulse" style={{ color: '#ead094', fontSize: '0.96rem' }}>VS</span>
                <img src="./assets/animated/boss_dragon.webp" alt="Naga Kristal" className="pixel vs-float-right" style={{ width: 124, height: 124 }} />
              </div>

              {user ? (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <span className="px-badge px-badge-gold">Rekor: {user.stats.bestScore.toLocaleString('id-ID')}</span>
                  <span className="px-badge px-badge-cyan">Endless Wave: {user.stats.bestEndlessWave}</span>
                  <span className="px-badge px-badge-emerald">Boss Kalah: {user.stats.totalBossesDefeated}</span>
                </div>
              ) : (
                <div style={{ fontSize: '0.73rem', color: '#c2b092', textAlign: 'center', lineHeight: 1.4 }}>
                  Masuk akun untuk menyimpan <strong>Rekor</strong>, <strong>Endless Wave</strong> &amp; masuk{' '}
                  <strong>Leaderboard Global</strong>.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Bottom Strip: Mechanics + Global/Local Leaderboard */}
        <div className="ui-enter-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
          <section className="px-panel" style={{ padding: 14 }}>
              <div className="font-pixel" style={{ color: '#ead094', fontSize: '0.84rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 7 }}>
                <Flame size={15} /> Mekanik Inti Duel
              </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: '#dfd0b4', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <li>
                <strong>Bubble Burst:</strong> tiap akhir 1 Pass, kartu ujung kanan terkunci, menembakkan Damage, &amp; menunda serangan Boss!
              </li>
              <li>
                <strong>Ritual Cawan TEMP:</strong> 3 langkah aman lewat <code>temp</code> memberi +8 Perisai &amp; +2 Mana.
              </li>
              <li>
                <strong>Early Exit CRIT:</strong> 1 Pass tanpa swap (<code>swapped = SALAH</code>) membuka serangan kritis <strong>2.5×–3.5×</strong>!
              </li>
              <li>
                <strong>Keyboard Cepat:</strong> <code>[A]</code> Tukar, <code>[D]</code> Tetap, <code>[1][2][3]</code> Skill Mana.
              </li>
            </ul>
          </section>

          <section className="px-panel" style={{ padding: 14 }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 6,
                marginBottom: 8,
              }}
            >
              <div className="font-pixel" style={{ color: '#6ed4e6', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {lbTab === 'local' ? <Trophy size={15} /> : <Globe size={15} />}
                {lbTab === 'local' ? 'Rekor Lokal' : 'Leaderboard Global'}
                {lbTab !== 'local' && totalPlayers > 0 && (
                  <span className="px-badge px-badge-cyan" style={{ padding: '1px 6px', fontSize: '0.62rem' }}>
                    {totalPlayers} Pemain
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                {serverOnline && (
                  <>
                    <button
                      type="button"
                      className={`px-btn px-btn-sm ${lbTab === 'global_all' ? 'px-btn-gold' : 'px-btn-ghost'}`}
                      style={{ padding: '2px 7px', fontSize: '0.64rem' }}
                      onClick={() => setLbTab('global_all')}
                    >
                      Semua
                    </button>
                    <button
                      type="button"
                      className={`px-btn px-btn-sm ${lbTab === 'global_campaign' ? 'px-btn-gold' : 'px-btn-ghost'}`}
                      style={{ padding: '2px 7px', fontSize: '0.64rem' }}
                      onClick={() => setLbTab('global_campaign')}
                    >
                      Petualangan
                    </button>
                    <button
                      type="button"
                      className={`px-btn px-btn-sm ${lbTab === 'global_endless' ? 'px-btn-gold' : 'px-btn-ghost'}`}
                      style={{ padding: '2px 7px', fontSize: '0.64rem' }}
                      onClick={() => setLbTab('global_endless')}
                    >
                      Endless
                    </button>
                    <button
                      type="button"
                      className="px-btn px-btn-ghost px-btn-sm"
                      style={{ padding: '2px 6px', fontSize: '0.64rem' }}
                      title="Muat ulang Leaderboard Global"
                      onClick={() => {
                        sound.playSfx('click');
                        setLbRefreshTick((t) => t + 1);
                      }}
                    >
                      <RefreshCw size={11} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={`px-btn px-btn-sm ${lbTab === 'local' ? 'px-btn-cyan' : 'px-btn-ghost'}`}
                  style={{ padding: '2px 7px', fontSize: '0.64rem' }}
                  onClick={() => setLbTab('local')}
                >
                  Lokal
                </button>
              </div>
            </div>

            {lbTab === 'local' ? (
              localScores.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.78rem', color: '#c9b99a' }}>
                  Belum ada catatan lokal di perangkat ini.
                </p>
              ) : (
                <div className="px-table-wrap">
                  <table className="px-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Mode</th>
                        <th>Skor</th>
                        <th>Capai</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {localScores.slice(0, 5).map((h, i) => (
                        <tr key={h.id}>
                          <td>{i + 1}</td>
                          <td>{h.mode === 'campaign' ? 'Petualangan' : 'Endless'}</td>
                          <td style={{ color: '#ffe28c', fontWeight: 700 }}>{h.score.toLocaleString('id-ID')}</td>
                          <td>{h.mode === 'campaign' ? `Babak ${h.stageReached}` : `W${h.stageReached}`}</td>
                          <td style={{ color: h.victory ? '#6ef0be' : h.surrendered ? '#ffe28c' : '#ff9ba3' }}>
                            {h.victory ? 'Menang' : h.surrendered ? 'Menyerah' : 'Gugur'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : lbLoading ? (
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#c9b99a' }}>Memuat papan peringkat...</p>
            ) : globalEntries.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#c9b99a' }}>
                {lbTab === 'global_all'
                  ? 'Belum ada pemain terdaftar. Daftar akun untuk masuk Papan Peringkat Global!'
                  : 'Belum ada pemain dengan catatan di mode ini.'}
              </p>
            ) : (
              <div className="px-table-wrap" style={{ maxHeight: 220, overflowY: 'auto' }}>
                <table className="px-table">
                  <thead>
                    <tr>
                      <th style={{ position: 'sticky', top: 0 }}>#</th>
                      <th style={{ position: 'sticky', top: 0 }}>Pemain</th>
                      <th style={{ position: 'sticky', top: 0 }}>Mode</th>
                      <th style={{ position: 'sticky', top: 0 }}>Skor</th>
                      <th style={{ position: 'sticky', top: 0 }}>Capai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {globalEntries.map((e, i) => {
                      const isMe = Boolean(user && (e.userId === user.id || e.username === user.username));
                      const modeLabel =
                        e.mode === 'campaign'
                          ? 'Petualangan'
                          : e.mode === 'endless'
                            ? 'Endless'
                            : 'Terdaftar';
                      const stageLabel =
                        e.mode === 'campaign'
                          ? `B${e.stageReached}${e.inProgress ? '*' : ''}`
                          : e.mode === 'endless'
                            ? `W${e.stageReached}${e.inProgress ? '*' : ''}`
                            : '-';
                      return (
                        <tr
                          key={e.id}
                          style={isMe ? { background: 'rgba(184, 140, 62, 0.16)' } : undefined}
                        >
                          <td>{i + 1}</td>
                          <td style={{ fontWeight: 700, color: isMe ? '#ead094' : '#f2e7ce' }}>
                            {e.playerName}
                            {isMe && (
                              <span style={{ fontSize: '0.65rem', color: '#8ee6c2', marginLeft: 5 }}>
                                (Kamu)
                              </span>
                            )}
                          </td>
                          <td style={{ color: e.mode ? '#f2e7ce' : '#a8967a' }}>{modeLabel}</td>
                          <td style={{ color: '#ead094', fontWeight: 700 }}>{e.score.toLocaleString('id-ID')}</td>
                          <td title={e.inProgress ? 'Run sedang berjalan / tersimpan' : undefined}>
                            {stageLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Login / Register Modal */}
      {showAuthModal && (
        <div className="modal-backdrop" onClick={() => setShowAuthModal(false)}>
          <div className="px-panel-gold modal-box" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="font-pixel" style={{ margin: 0, color: '#ffe28c', fontSize: '0.96rem' }}>
                {authTab === 'login' ? 'Masuk Akun Code-Caster' : 'Daftar Akun Baru'}
              </h2>
              <button type="button" className="px-btn px-btn-ghost px-btn-sm" onClick={() => setShowAuthModal(false)}>
                <X size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
              <button
                type="button"
                className={`px-btn px-btn-sm ${authTab === 'login' ? 'px-btn-gold' : 'px-btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setAuthTab('login');
                  setAuthError('');
                }}
              >
                <LogIn size={13} /> Masuk
              </button>
              <button
                type="button"
                className={`px-btn px-btn-sm ${authTab === 'register' ? 'px-btn-cyan' : 'px-btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setAuthTab('register');
                  setAuthError('');
                }}
              >
                <UserPlus size={13} /> Daftar Baru
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 4, fontSize: '0.78rem', color: '#dfd0b4' }}>
                  Username
                </label>
                <input
                  className="px-input"
                  style={{ background: '#140c09', border: '2px solid #593c21', color: '#f2e7ce', padding: '8px 10px', width: '100%', fontFamily: 'inherit' }}
                  type="text"
                  placeholder="contoh: penyihir_kode"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              {authTab === 'register' && (
                <div>
                  <label style={{ display: 'block', marginBottom: 4, fontSize: '0.78rem', color: '#dfd0b4' }}>
                    Nama Tampilan (Leaderboard)
                  </label>
                  <input
                    className="px-input"
                    style={{ background: '#140c09', border: '2px solid #593c21', color: '#f2e7ce', padding: '8px 10px', width: '100%', fontFamily: 'inherit' }}
                    type="text"
                    placeholder="Opsional, misal: Varrel"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', marginBottom: 4, fontSize: '0.78rem', color: '#dfd0b4' }}>
                  Password
                </label>
                <input
                  className="px-input"
                  style={{ background: '#140c09', border: '2px solid #593c21', color: '#f2e7ce', padding: '8px 10px', width: '100%', fontFamily: 'inherit' }}
                  type="password"
                  placeholder="Minimal 4 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {authError && (
                <div className="px-badge px-badge-crimson" style={{ padding: '6px 9px' }}>
                  {authError}
                </div>
              )}

              <button type="submit" className="px-btn px-btn-gold" disabled={authBusy} style={{ marginTop: 4 }}>
                {authBusy ? 'Memproses...' : authTab === 'login' ? 'Masuk & Sinkronkan' : 'Buat Akun'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Codex / Relic Guide Modal */}
      {showGuide && (
        <div className="modal-backdrop" onClick={() => setShowGuide(false)}>
          <div className="px-panel-gold modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, borderBottom: '2px solid #6b4b26', paddingBottom: 10 }}>
              <h2 className="font-pixel" style={{ margin: 0, color: '#ffe28c', fontSize: '0.98rem' }}>
                Buku Mantra &amp; Daftar Relik
              </h2>
              <button type="button" className="px-btn px-btn-ghost px-btn-sm" onClick={() => setShowGuide(false)}>
                <X size={15} />
              </button>
            </div>

            <div className="px-panel-inset" style={{ padding: 12, marginBottom: 14, fontSize: '0.81rem', color: '#f2e7ce' }}>
              <div><strong style={{ color: '#6ed4e6' }}>Ascending (Kecil → Besar):</strong> Tukar jika kartu kiri <code>&gt;</code> kartu kanan.</div>
              <div style={{ marginTop: 4 }}><strong style={{ color: '#ead094' }}>Descending (Besar → Kecil):</strong> Tukar jika kartu kiri <code>&lt;</code> kartu kanan.</div>
              <div style={{ marginTop: 4 }}><strong style={{ color: '#7be0b7' }}>Early Exit:</strong> Hanya aktif jika sepanjang 1 Pass penuh tidak terjadi pertukaran (<code>swapped = SALAH</code>).</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
              {RELICS.map((r) => (
                <div
                  key={r.id}
                  className="px-panel-inset"
                  style={{
                    padding: 10,
                    display: 'flex',
                    gap: 10,
                    alignItems: 'flex-start',
                  }}
                >
                  <img src={r.icon} alt={r.name} className="pixel" style={{ width: 46, height: 46, flexShrink: 0 }} />
                  <div>
                    <div className="font-pixel" style={{ fontSize: '0.78rem', color: '#ffe28c' }}>{r.name}</div>
                    <span className="px-badge" style={{ fontSize: '0.64rem', margin: '3px 0' }}>{r.rarity}</span>
                    <div style={{ fontSize: '0.74rem', color: '#dfd0b4' }}>{r.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
