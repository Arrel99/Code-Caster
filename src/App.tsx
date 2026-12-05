import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  apiCheckHealth,
  apiDeleteSave,
  apiLogout,
  apiMarkMateri,
  apiMe,
  apiRecordRun,
  apiSaveRun,
  getAuthToken,
  type AuthUser,
} from './api';
import { sound } from './audio';
import { BattleView } from './components/BattleView';
import { RelicDraftView } from './components/RelicDraftView';
import { RunSummaryView } from './components/RunSummaryView';
import { StageBriefingView } from './components/StageBriefingView';
import { StudyView } from './components/StudyView';
import { TitleView } from './components/TitleView';
import { CAMPAIGN_STAGES, getEndlessStage } from './data/gameData';
import {
  clearSavedRun,
  loadAllSavedRuns,
  loadStats,
  markMateriCompleted,
  recordRunFinish,
  saveActiveRun,
  type PlayerStats,
  type SavedRunsMap,
} from './storage';
import type { GameMode, RelicDef, RelicId, RunState, SavedBattleSnapshot, SavedRunData } from './types';

type Screen =
  | { kind: 'title' }
  | { kind: 'study' }
  | { kind: 'briefing' }
  | { kind: 'battle'; snapshot?: SavedBattleSnapshot }
  | { kind: 'draft'; clearedTitle: string; choiceIds?: RelicId[] }
  | { kind: 'summary'; victory: boolean; surrendered?: boolean };

function createNewRun(mode: GameMode): RunState {
  return {
    mode,
    stageIndex: 0,
    playerHp: 100,
    playerMaxHp: 100,
    score: 0,
    relics: [],
    totalSwaps: 0,
    totalEarlyExits: 0,
    maxCombo: 0,
    bossesDefeated: 0,
  };
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'title' });
  const [run, setRun] = useState<RunState>(() => createNewRun('campaign'));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [serverOnline, setServerOnline] = useState<boolean>(false);
  const [localStats, setLocalStats] = useState<PlayerStats>(() => loadStats());
  const [savedRuns, setSavedRuns] = useState<SavedRunsMap>(() => loadAllSavedRuns());
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());

  const autoSaveTimerRef = useRef<number | null>(null);

  // Hydrate server health & existing session on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const online = await apiCheckHealth();
      if (!active) return;
      setServerOnline(online);
      if (online && getAuthToken()) {
        const res = await apiMe();
        if (!active) return;
        if (res.ok) {
          setUser(res.data.user);
          setSavedRuns(res.data.savedRuns);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unlock = () => {
      sound.unlock();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    if (screen.kind === 'battle') {
      sound.playBgm('duel');
    } else {
      sound.playBgm('academy');
    }
  }, [screen.kind]);

  const effectiveStats: PlayerStats = user ? user.stats : localStats;
  const materiCompleted = user ? user.stats.materiCompleted : localStats.materiCompleted;

  const activeBoss =
    run.mode === 'campaign'
      ? CAMPAIGN_STAGES[Math.min(run.stageIndex, CAMPAIGN_STAGES.length - 1)]
      : getEndlessStage(run.stageIndex);

  const handleAuthSuccess = (authUser: AuthUser, cloudSaves: SavedRunsMap) => {
    setUser(authUser);
    setSavedRuns(cloudSaves);
  };

  const handleLogout = async () => {
    await apiLogout();
    setUser(null);
    setSavedRuns(loadAllSavedRuns());
    setLocalStats(loadStats());
  };

  const persistSave = (payload: SavedRunData, immediate: boolean) => {
    // Always keep local copy immediately
    setSavedRuns((prev) => ({ ...prev, [payload.run.mode]: payload }));
    if (!user) {
      saveActiveRun(payload);
      return;
    }

    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const pushCloud = () => {
      void apiSaveRun(payload.run.mode, payload).then((res) => {
        if (res.ok) setSavedRuns(res.data.savedRuns);
      });
    };

    if (immediate) {
      pushCloud();
    } else {
      autoSaveTimerRef.current = window.setTimeout(pushCloud, 550);
    }
  };

  const removeSave = (mode: GameMode) => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (user) {
      setSavedRuns((prev) => {
        const copy = { ...prev };
        delete copy[mode];
        return copy;
      });
      void apiDeleteSave(mode);
    } else {
      setSavedRuns(clearSavedRun(mode));
    }
  };

  const handleStartRun = (mode: GameMode) => {
    if (!materiCompleted) {
      sound.playSfx('error');
      setScreen({ kind: 'study' });
      return;
    }
    removeSave(mode);
    setRun(createNewRun(mode));
    setScreen({ kind: 'briefing' });
  };

  const handleResumeSaved = (mode: GameMode) => {
    const target = savedRuns[mode];
    if (!target) return;
    setRun(target.run);
    if (target.screenKind === 'draft') {
      setScreen({
        kind: 'draft',
        clearedTitle: target.draftClearedTitle || 'Babak Tuntas',
        choiceIds: target.draftChoiceIds,
      });
    } else if (target.battleSnapshot) {
      setScreen({ kind: 'battle', snapshot: target.battleSnapshot });
    } else {
      setScreen({ kind: 'briefing' });
    }
  };

  const handleBackOrSaveQuitFromBriefing = () => {
    if (run.stageIndex > 0) {
      persistSave(
        {
          savedAt: new Date().toISOString(),
          screenKind: 'battle',
          run,
        },
        true
      );
    }
    setScreen({ kind: 'title' });
  };

  const handleAutoSaveBattle = (snapshot: SavedBattleSnapshot) => {
    persistSave(
      {
        savedAt: new Date().toISOString(),
        screenKind: 'battle',
        run,
        battleSnapshot: snapshot,
      },
      false
    );
  };

  const handleSaveAndQuitFromBattle = (snapshot: SavedBattleSnapshot) => {
    persistSave(
      {
        savedAt: new Date().toISOString(),
        screenKind: 'battle',
        run,
        battleSnapshot: snapshot,
      },
      true
    );
    setScreen({ kind: 'title' });
  };

  const handleAutoSaveDraft = (clearedTitle: string, choiceIds: RelicId[]) => {
    persistSave(
      {
        savedAt: new Date().toISOString(),
        screenKind: 'draft',
        run,
        draftClearedTitle: clearedTitle,
        draftChoiceIds: choiceIds,
      },
      true
    );
  };

  const handleSaveAndQuitFromDraft = (clearedTitle: string, choiceIds: RelicId[]) => {
    handleAutoSaveDraft(clearedTitle, choiceIds);
    setScreen({ kind: 'title' });
  };

  const handleCompleteMateri = () => {
    if (user) {
      setUser((prev) =>
        prev ? { ...prev, stats: { ...prev.stats, materiCompleted: true } } : prev
      );
      void apiMarkMateri().then((res) => {
        if (res.ok) setUser(res.data.user);
      });
    } else {
      setLocalStats(markMateriCompleted());
    }
  };

  const submitFinishedRun = (params: {
    mode: GameMode;
    score: number;
    stageReached: number;
    victory: boolean;
    surrendered?: boolean;
    relicCount: number;
    bossesDefeated: number;
    earlyExits: number;
  }) => {
    recordRunFinish(params);
    setLocalStats(loadStats());
    if (user) {
      void apiRecordRun(params).then((res) => {
        if (res.ok) {
          setUser(res.data.user);
          setSavedRuns(res.data.savedRuns);
        }
      });
    }
  };

  const handleBattleWin = (summary: {
    remainingHp: number;
    scoreGained: number;
    swaps: number;
    earlyExits: number;
    maxCombo: number;
  }) => {
    removeSave(run.mode);
    const clearedTitle = activeBoss.title;
    const nextRun: RunState = {
      ...run,
      playerHp: Math.min(run.playerMaxHp, summary.remainingHp + 10),
      score: run.score + summary.scoreGained,
      totalSwaps: run.totalSwaps + summary.swaps,
      totalEarlyExits: run.totalEarlyExits + summary.earlyExits,
      maxCombo: Math.max(run.maxCombo, summary.maxCombo),
      bossesDefeated: run.bossesDefeated + 1,
    };
    setRun(nextRun);

    const isCampaignFinal = run.mode === 'campaign' && run.stageIndex >= CAMPAIGN_STAGES.length - 1;
    if (isCampaignFinal) {
      const finalScore = nextRun.score + 300;
      submitFinishedRun({
        mode: nextRun.mode,
        score: finalScore,
        stageReached: CAMPAIGN_STAGES.length,
        victory: true,
        relicCount: nextRun.relics.length,
        bossesDefeated: nextRun.bossesDefeated,
        earlyExits: nextRun.totalEarlyExits,
      });
      setRun({ ...nextRun, score: finalScore });
      setScreen({ kind: 'summary', victory: true });
      return;
    }

    setScreen({ kind: 'draft', clearedTitle });
  };

  const handleBattleLose = (
    summary: {
      scoreGained: number;
      swaps: number;
      earlyExits: number;
      maxCombo: number;
    },
    surrendered = false
  ) => {
    removeSave(run.mode);
    const finalRun: RunState = {
      ...run,
      playerHp: surrendered ? run.playerHp : 0,
      score: run.score + summary.scoreGained,
      totalSwaps: run.totalSwaps + summary.swaps,
      totalEarlyExits: run.totalEarlyExits + summary.earlyExits,
      maxCombo: Math.max(run.maxCombo, summary.maxCombo),
    };
    setRun(finalRun);
    submitFinishedRun({
      mode: finalRun.mode,
      score: finalRun.score,
      stageReached: finalRun.stageIndex + 1,
      victory: false,
      surrendered,
      relicCount: finalRun.relics.length,
      bossesDefeated: finalRun.bossesDefeated,
      earlyExits: finalRun.totalEarlyExits,
    });
    setScreen({ kind: 'summary', victory: false, surrendered });
  };

  const handleSurrenderFromDraft = () => {
    removeSave(run.mode);
    submitFinishedRun({
      mode: run.mode,
      score: run.score,
      stageReached: run.stageIndex + 1,
      victory: false,
      surrendered: true,
      relicCount: run.relics.length,
      bossesDefeated: run.bossesDefeated,
      earlyExits: run.totalEarlyExits,
    });
    setScreen({ kind: 'summary', victory: false, surrendered: true });
  };

  const handlePickRelic = (relic: RelicDef) => {
    let nextMaxHp = run.playerMaxHp;
    let nextHp = run.playerHp;
    if (relic.id === 'bubble_cloak') {
      nextMaxHp += 25;
      nextHp = Math.min(nextMaxHp, nextHp + 30);
    }
    const nextRelics = run.relics.includes(relic.id) ? run.relics : [...run.relics, relic.id];
    const nextRun: RunState = {
      ...run,
      stageIndex: run.stageIndex + 1,
      playerMaxHp: nextMaxHp,
      playerHp: nextHp,
      relics: nextRelics,
    };
    setRun(nextRun);
    persistSave(
      {
        savedAt: new Date().toISOString(),
        screenKind: 'battle',
        run: nextRun,
      },
      true
    );
    setScreen({ kind: 'briefing' });
  };

  const handleRestHeal = () => {
    const nextRun: RunState = {
      ...run,
      stageIndex: run.stageIndex + 1,
      playerHp: Math.min(run.playerMaxHp, run.playerHp + 35),
    };
    setRun(nextRun);
    persistSave(
      {
        savedAt: new Date().toISOString(),
        screenKind: 'battle',
        run: nextRun,
      },
      true
    );
    setScreen({ kind: 'briefing' });
  };

  const handleToggleMute = () => {
    sound.unlock();
    const next = sound.toggleMute();
    setMuted(next);
    if (!next) sound.playSfx('click');
  };

  return (
    <div
      className="world-backdrop"
      style={{
        backgroundImage:
          "linear-gradient(180deg, rgba(14, 9, 8, 0.52) 0%, rgba(12, 8, 7, 0.78) 100%), url('./assets/animated/bg_library.webp')",
      }}
    >
      {screen.kind !== 'battle' && screen.kind !== 'title' && (
        <button
          type="button"
          className="px-btn px-btn-ghost px-btn-sm floating-audio-btn"
          onClick={handleToggleMute}
          title={muted ? 'Nyalakan Audio' : 'Bisukan Audio'}
        >
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          {muted ? 'Mati' : 'BGM/SFX'}
        </button>
      )}

      {screen.kind === 'title' && (
        <TitleView
          user={user}
          serverOnline={serverOnline}
          stats={effectiveStats}
          materiCompleted={materiCompleted}
          savedRuns={savedRuns}
          muted={muted}
          onToggleMute={handleToggleMute}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
          onOpenStudy={() => setScreen({ kind: 'study' })}
          onResumeSaved={handleResumeSaved}
          onStartRun={handleStartRun}
        />
      )}

      {screen.kind === 'study' && (
        <StudyView
          alreadyCompleted={materiCompleted}
          onComplete={handleCompleteMateri}
          onStartAdventure={() => {
            removeSave('campaign');
            setRun(createNewRun('campaign'));
            setScreen({ kind: 'briefing' });
          }}
          onBackTitle={() => setScreen({ kind: 'title' })}
        />
      )}

      {screen.kind === 'briefing' && (
        <StageBriefingView
          boss={activeBoss}
          mode={run.mode}
          stageIndex={run.stageIndex}
          playerHp={run.playerHp}
          playerMaxHp={run.playerMaxHp}
          relicCount={run.relics.length}
          onStartBattle={() => setScreen({ kind: 'battle' })}
          onOpenFullStudy={run.stageIndex === 0 ? () => setScreen({ kind: 'study' }) : undefined}
          onBackOrSaveQuit={handleBackOrSaveQuitFromBriefing}
        />
      )}

      {screen.kind === 'battle' && (
        <BattleView
          key={`${run.mode}_${run.stageIndex}_${screen.snapshot ? 'resumed' : 'fresh'}`}
          boss={activeBoss}
          playerHp={run.playerHp}
          playerMaxHp={run.playerMaxHp}
          relics={run.relics}
          score={run.score}
          muted={muted}
          onToggleMute={handleToggleMute}
          initialSnapshot={screen.snapshot}
          onAutoSave={handleAutoSaveBattle}
          onBattleWin={handleBattleWin}
          onBattleLose={(summary) => handleBattleLose(summary, false)}
          onSaveAndQuit={handleSaveAndQuitFromBattle}
          onSurrender={(summary) => handleBattleLose(summary, true)}
        />
      )}

      {screen.kind === 'draft' && (
        <RelicDraftView
          clearedStageTitle={screen.clearedTitle}
          playerHp={run.playerHp}
          playerMaxHp={run.playerMaxHp}
          ownedRelics={run.relics}
          score={run.score}
          initialChoiceIds={screen.choiceIds}
          onAutoSave={(choiceIds) => handleAutoSaveDraft(screen.clearedTitle, choiceIds)}
          onPickRelic={handlePickRelic}
          onRestHeal={handleRestHeal}
          onSaveAndQuit={(choiceIds) => handleSaveAndQuitFromDraft(screen.clearedTitle, choiceIds)}
          onSurrender={handleSurrenderFromDraft}
        />
      )}

      {screen.kind === 'summary' && (
        <RunSummaryView
          run={run}
          victory={screen.victory}
          surrendered={screen.surrendered}
          onRetry={() => handleStartRun(run.mode)}
          onBackTitle={() => setScreen({ kind: 'title' })}
        />
      )}
    </div>
  );
}

export default App;
