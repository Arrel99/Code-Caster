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
import { TutorialView } from './components/TutorialView';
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
  | { kind: 'study'; returnTo?: 'title' | 'briefing' }
  | { kind: 'tutorial' }
  | { kind: 'briefing'; resumeSnapshot?: SavedBattleSnapshot }
  | { kind: 'battle'; snapshot?: SavedBattleSnapshot }
  | { kind: 'draft'; clearedTitle: string; choiceIds?: RelicId[] }
  | { kind: 'summary'; victory: boolean; surrendered?: boolean };

interface HistoryNavState {
  appNav: true;
  depth: number;
  kind: Screen['kind'];
}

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
  const [leaderboardVersion, setLeaderboardVersion] = useState<number>(0);

  const autoSaveTimerRef = useRef<number | null>(null);

  // Navigation stack mirrored with window.history so Browser Back & in-app Back stay 100% in sync
  const navStackRef = useRef<Screen[]>([{ kind: 'title' }]);
  const screenRef = useRef<Screen>(screen);
  const runRef = useRef<RunState>(run);
  const latestBattleSnapshotRef = useRef<SavedBattleSnapshot | undefined>(undefined);
  const latestDraftRef = useRef<{ clearedTitle: string; choiceIds: RelicId[] } | undefined>(undefined);
  const forceTitleOnNextPopRef = useRef(false);

  screenRef.current = screen;
  runRef.current = run;

  const persistSaveRef = useRef<(payload: SavedRunData, immediate: boolean) => void>(() => {});

  const pushScreen = (next: Screen) => {
    const stack = [...navStackRef.current, next];
    navStackRef.current = stack;
    const state: HistoryNavState = { appNav: true, depth: stack.length - 1, kind: next.kind };
    window.history.pushState(state, '', `#${next.kind}`);
    setScreen(next);
  };

  const replaceScreen = (next: Screen) => {
    const stack = navStackRef.current.length > 0 ? [...navStackRef.current] : [{ kind: 'title' } as Screen];
    stack[stack.length - 1] = next;
    navStackRef.current = stack;
    const state: HistoryNavState = { appNav: true, depth: stack.length - 1, kind: next.kind };
    window.history.replaceState(state, '', `#${next.kind}`);
    setScreen(next);
  };

  const goBack = () => {
    if (navStackRef.current.length > 1) {
      window.history.back();
    } else {
      navStackRef.current = [{ kind: 'title' }];
      window.history.replaceState({ appNav: true, depth: 0, kind: 'title' } satisfies HistoryNavState, '', '#title');
      setScreen({ kind: 'title' });
    }
  };

  const goHome = () => {
    const depth = navStackRef.current.length - 1;
    if (depth > 0) {
      forceTitleOnNextPopRef.current = true;
      window.history.go(-depth);
    } else {
      navStackRef.current = [{ kind: 'title' }];
      window.history.replaceState({ appNav: true, depth: 0, kind: 'title' } satisfies HistoryNavState, '', '#title');
      setScreen({ kind: 'title' });
    }
  };

  // Initialize history root entry and listen to Browser Back / Forward (popstate)
  useEffect(() => {
    const initialState: HistoryNavState = { appNav: true, depth: 0, kind: 'title' };
    window.history.replaceState(initialState, '', '#title');

    const handlePopState = (e: PopStateEvent) => {
      const current = screenRef.current;
      const currentRun = runRef.current;
      const state = e.state as Partial<HistoryNavState> | null;

      // Explicit jump straight back to Title (e.g., Save & Quit or Home button)
      if (forceTitleOnNextPopRef.current) {
        forceTitleOnNextPopRef.current = false;
        navStackRef.current = [{ kind: 'title' }];
        setScreen({ kind: 'title' });
        return;
      }

      const targetDepth = typeof state?.depth === 'number' ? state.depth : 0;
      const stack = navStackRef.current;

      // Prevent stale browser Forward jumps past our active stack
      if (targetDepth >= stack.length) {
        const curDepth = Math.max(0, stack.length - 1);
        window.history.replaceState(
          { appNav: true, depth: curDepth, kind: current.kind } satisfies HistoryNavState,
          '',
          `#${current.kind}`
        );
        return;
      }

      // Leaving a finished summary or post-battle relic draft via Back always lands safely on Title
      if (current.kind === 'draft' || current.kind === 'summary') {
        if (current.kind === 'draft' && latestDraftRef.current) {
          persistSaveRef.current(
            {
              savedAt: new Date().toISOString(),
              screenKind: 'draft',
              run: currentRun,
              draftClearedTitle: latestDraftRef.current.clearedTitle,
              draftChoiceIds: latestDraftRef.current.choiceIds,
            },
            true
          );
        }
        if (targetDepth > 0) {
          forceTitleOnNextPopRef.current = true;
          window.history.go(-targetDepth);
          return;
        }
        navStackRef.current = [{ kind: 'title' }];
        setScreen({ kind: 'title' });
        return;
      }

      const nextStack = stack.slice(0, targetDepth + 1);
      let target = nextStack[nextStack.length - 1] || ({ kind: 'title' } as Screen);

      // Stepping back from Battle: immediately save live snapshot so zero progress is lost!
      if (current.kind === 'battle' && latestBattleSnapshotRef.current) {
        const snap = latestBattleSnapshotRef.current;
        persistSaveRef.current(
          {
            savedAt: new Date().toISOString(),
            screenKind: 'battle',
            run: currentRun,
            battleSnapshot: snap,
          },
          true
        );
        if (target.kind === 'briefing') {
          target = { kind: 'briefing', resumeSnapshot: snap };
          nextStack[nextStack.length - 1] = target;
        }
      }

      // Stepping back from Briefing to an earlier/stale screen or from Stage 2+ always saves & returns cleanly to Title
      if (
        current.kind === 'briefing' &&
        (target.kind === 'title' ||
          target.kind === 'briefing' ||
          target.kind === 'study' ||
          currentRun.stageIndex > 0)
      ) {
        if (current.resumeSnapshot) {
          persistSaveRef.current(
            {
              savedAt: new Date().toISOString(),
              screenKind: 'battle',
              run: currentRun,
              battleSnapshot: current.resumeSnapshot,
            },
            true
          );
        } else if (currentRun.stageIndex > 0) {
          persistSaveRef.current(
            {
              savedAt: new Date().toISOString(),
              screenKind: 'battle',
              run: currentRun,
            },
            true
          );
        }
        if (targetDepth > 0) {
          forceTitleOnNextPopRef.current = true;
          window.history.go(-targetDepth);
          return;
        }
        navStackRef.current = [{ kind: 'title' }];
        setScreen({ kind: 'title' });
        return;
      }

      navStackRef.current = nextStack;
      setScreen(target);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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
    setLeaderboardVersion((v) => v + 1);
  };

  const handleLogout = async () => {
    await apiLogout();
    setUser(null);
    setSavedRuns(loadAllSavedRuns());
    setLocalStats(loadStats());
  };

  const persistSave = (payload: SavedRunData, immediate: boolean) => {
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
        if (res.ok) {
          setSavedRuns(res.data.savedRuns);
          if (res.data.user) setUser(res.data.user);
          setLeaderboardVersion((v) => v + 1);
        }
      });
    };

    if (immediate) {
      pushCloud();
    } else {
      autoSaveTimerRef.current = window.setTimeout(pushCloud, 550);
    }
  };
  persistSaveRef.current = persistSave;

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
      pushScreen({ kind: 'study', returnTo: 'title' });
      return;
    }
    removeSave(mode);
    latestBattleSnapshotRef.current = undefined;
    latestDraftRef.current = undefined;
    setRun(createNewRun(mode));
    if (screen.kind === 'title') {
      pushScreen({ kind: 'briefing' });
    } else {
      replaceScreen({ kind: 'briefing' });
    }
  };

  const handleResumeSaved = (mode: GameMode) => {
    const target = savedRuns[mode];
    if (!target) return;
    setRun(target.run);
    if (target.screenKind === 'draft') {
      latestBattleSnapshotRef.current = undefined;
      pushScreen({
        kind: 'draft',
        clearedTitle: target.draftClearedTitle || 'Babak Tuntas',
        choiceIds: target.draftChoiceIds,
      });
    } else if (target.battleSnapshot) {
      latestBattleSnapshotRef.current = target.battleSnapshot;
      pushScreen({ kind: 'battle', snapshot: target.battleSnapshot });
    } else {
      latestBattleSnapshotRef.current = undefined;
      pushScreen({ kind: 'briefing' });
    }
  };

  const handleAutoSaveBattle = (snapshot: SavedBattleSnapshot) => {
    latestBattleSnapshotRef.current = snapshot;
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
    latestBattleSnapshotRef.current = snapshot;
    persistSave(
      {
        savedAt: new Date().toISOString(),
        screenKind: 'battle',
        run,
        battleSnapshot: snapshot,
      },
      true
    );
    goHome();
  };

  const handleBackToBriefingFromBattle = (snapshot: SavedBattleSnapshot) => {
    latestBattleSnapshotRef.current = snapshot;
    persistSave(
      {
        savedAt: new Date().toISOString(),
        screenKind: 'battle',
        run,
        battleSnapshot: snapshot,
      },
      true
    );
    // If previous page in stack is already Briefing, pop cleanly with browser history;
    // otherwise (e.g. resumed directly from Title), push Briefing with resumeSnapshot!
    const prev = navStackRef.current[navStackRef.current.length - 2];
    if (prev?.kind === 'briefing') {
      goBack();
    } else {
      replaceScreen({ kind: 'briefing', resumeSnapshot: snapshot });
    }
  };

  const handleAutoSaveDraft = (clearedTitle: string, choiceIds: RelicId[]) => {
    latestDraftRef.current = { clearedTitle, choiceIds };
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
    goHome();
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
    if (user) {
      void apiRecordRun(params).then((res) => {
        if (res.ok) {
          setUser(res.data.user);
          setSavedRuns(res.data.savedRuns);
          setLeaderboardVersion((v) => v + 1);
        }
      });
    } else {
      recordRunFinish(params);
      setLocalStats(loadStats());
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
    latestBattleSnapshotRef.current = undefined;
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
      replaceScreen({ kind: 'summary', victory: true });
      return;
    }

    replaceScreen({ kind: 'draft', clearedTitle });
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
    latestBattleSnapshotRef.current = undefined;
    latestDraftRef.current = undefined;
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
    replaceScreen({ kind: 'summary', victory: false, surrendered });
  };

  const handleSurrenderFromDraft = () => {
    removeSave(run.mode);
    latestDraftRef.current = undefined;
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
    replaceScreen({ kind: 'summary', victory: false, surrendered: true });
  };

  const handlePickRelic = (relic: RelicDef) => {
    latestDraftRef.current = undefined;
    latestBattleSnapshotRef.current = undefined;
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
    replaceScreen({ kind: 'briefing' });
  };

  const handleRestHeal = () => {
    latestDraftRef.current = undefined;
    latestBattleSnapshotRef.current = undefined;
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
    replaceScreen({ kind: 'briefing' });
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
      {screen.kind !== 'battle' && screen.kind !== 'title' && screen.kind !== 'tutorial' && (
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
          leaderboardVersion={leaderboardVersion}
          muted={muted}
          onToggleMute={handleToggleMute}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
          onOpenStudy={() => pushScreen({ kind: 'study', returnTo: 'title' })}
          onOpenTutorial={() => pushScreen({ kind: 'tutorial' })}
          onResumeSaved={handleResumeSaved}
          onStartRun={handleStartRun}
        />
      )}

      {screen.kind === 'study' && (
        <StudyView
          alreadyCompleted={materiCompleted}
          backLabel={screen.returnTo === 'briefing' ? 'Kembali ke Briefing' : 'Kembali'}
          completeLabel={
            screen.returnTo === 'briefing'
              ? 'Kembali ke Briefing Duel'
              : 'Lanjut ke Tutorial Interaktif'
          }
          onComplete={handleCompleteMateri}
          onStartAdventure={() => {
            if (screen.returnTo === 'briefing') {
              goBack();
              return;
            }
            pushScreen({ kind: 'tutorial' });
          }}
          onBack={goBack}
        />
      )}

      {screen.kind === 'tutorial' && (
        <TutorialView
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartAdventure={() => {
            removeSave('campaign');
            latestBattleSnapshotRef.current = undefined;
            setRun(createNewRun('campaign'));
            replaceScreen({ kind: 'briefing' });
          }}
          onBack={goBack}
          onBackTitle={goHome}
        />
      )}

      {screen.kind === 'briefing' && (
        <StageBriefingView
          boss={activeBoss}
          mode={run.mode}
          stageIndex={run.stageIndex}
          playerHp={screen.resumeSnapshot?.hp ?? run.playerHp}
          playerMaxHp={run.playerMaxHp}
          relicCount={run.relics.length}
          hasActiveBattle={Boolean(screen.resumeSnapshot)}
          onStartBattle={() => pushScreen({ kind: 'battle', snapshot: screen.resumeSnapshot })}
          onOpenFullStudy={() => pushScreen({ kind: 'study', returnTo: 'briefing' })}
          onBackOrSaveQuit={() => {
            if (screen.resumeSnapshot) {
              persistSave(
                {
                  savedAt: new Date().toISOString(),
                  screenKind: 'battle',
                  run,
                  battleSnapshot: screen.resumeSnapshot,
                },
                true
              );
              goHome();
            } else if (run.stageIndex > 0) {
              persistSave(
                {
                  savedAt: new Date().toISOString(),
                  screenKind: 'battle',
                  run,
                },
                true
              );
              goHome();
            } else {
              goBack();
            }
          }}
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
          onBackToBriefing={handleBackToBriefingFromBattle}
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
          onBackTitle={goHome}
        />
      )}
    </div>
  );
}

export default App;
