import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  Flag,
  Heart,
  Save,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { sound } from '../audio';
import { generateBattleDeck, getRelic } from '../data/gameData';
import { EmberParticles } from './EmberParticles';
import type {
  BossConfig,
  CardUnit,
  FloatingPop,
  MonsterKind,
  RelicId,
  SavedBattleSnapshot,
  SortDirection,
} from '../types';

interface BattleViewProps {
  boss: BossConfig;
  playerHp: number;
  playerMaxHp: number;
  relics: RelicId[];
  score: number;
  muted: boolean;
  onToggleMute: () => void;
  initialSnapshot?: SavedBattleSnapshot;
  onAutoSave: (snapshot: SavedBattleSnapshot) => void;
  onBackToBriefing: (snapshot: SavedBattleSnapshot) => void;
  onBattleWin: (summary: {
    remainingHp: number;
    scoreGained: number;
    swaps: number;
    earlyExits: number;
    maxCombo: number;
  }) => void;
  onBattleLose: (summary: {
    scoreGained: number;
    swaps: number;
    earlyExits: number;
    maxCombo: number;
  }) => void;
  onSaveAndQuit: (snapshot: SavedBattleSnapshot) => void;
  onSurrender: (summary: {
    scoreGained: number;
    swaps: number;
    earlyExits: number;
    maxCombo: number;
  }) => void;
}

function spriteFor(kind: MonsterKind): string {
  if (kind === 'slime') return './assets/animated/slime_anomaly.webp';
  if (kind === 'wisp') return './assets/animated/wisp_anomaly.webp';
  return './assets/animated/golem_boss.webp';
}

export function BattleView({
  boss,
  playerHp: initialHp,
  playerMaxHp,
  relics,
  score: baseScore,
  muted,
  onToggleMute,
  initialSnapshot,
  onAutoSave,
  onBackToBriefing,
  onBattleWin,
  onBattleLose,
  onSaveAndQuit,
  onSurrender,
}: BattleViewProps) {
  const hasRelic = (id: RelicId) => relics.includes(id);
  const tempQuota = boss.tempRitualQuota ?? 2;
  const fogCount = boss.fogCount ?? 1;
  const bossShieldGain = boss.bossShieldGain ?? 14;
  const scoreMult = boss.scoreMultiplier ?? 1;

  // Combat HP / Resources
  const [hp, setHp] = useState(initialSnapshot?.hp ?? initialHp);
  const [shield, setShield] = useState(initialSnapshot?.shield ?? 0);
  const [mana, setMana] = useState(
    () => initialSnapshot?.mana ?? (hasRelic('mana_lantern') ? 4 : 1)
  );
  const [bossHp, setBossHp] = useState(initialSnapshot?.bossHp ?? boss.maxHp);
  const [bossShield, setBossShield] = useState(initialSnapshot?.bossShield ?? 0);
  const [bossCountdown, setBossCountdown] = useState(
    initialSnapshot?.bossCountdown ?? boss.attackCooldown
  );

  // Combo & Score
  const [combo, setCombo] = useState(initialSnapshot?.combo ?? 0);
  const [maxCombo, setMaxCombo] = useState(initialSnapshot?.maxCombo ?? 0);
  const [scoreGained, setScoreGained] = useState(initialSnapshot?.scoreGained ?? 0);
  const [totalSwaps, setTotalSwaps] = useState(initialSnapshot?.totalSwaps ?? 0);
  const [totalEarlyExits, setTotalEarlyExits] = useState(initialSnapshot?.totalEarlyExits ?? 0);

  // Bubble Sort Deck State
  const [deckWave, setDeckWave] = useState(initialSnapshot?.deckWave ?? 1);
  const [direction, setDirection] = useState<SortDirection>(
    initialSnapshot?.direction ?? boss.direction
  );
  const [cards, setCards] = useState<CardUnit[]>(
    () =>
      initialSnapshot?.cards ??
      generateBattleDeck(
        boss.cardCount,
        boss.direction,
        boss.nearlySortedChance,
        boss.fogCurseEnabled,
        1,
        fogCount
      )
  );
  const [passIndex, setPassIndex] = useState(initialSnapshot?.passIndex ?? 0);
  const [j, setJ] = useState(initialSnapshot?.j ?? 0);
  const [lockedFrom, setLockedFrom] = useState(initialSnapshot?.lockedFrom ?? boss.cardCount);
  const [swappedInPass, setSwappedInPass] = useState(initialSnapshot?.swappedInPass ?? false);

  // Combat Phase & Ritual TEMP
  const [phase, setPhase] = useState<'decide' | 'temp_ritual' | 'pass_check' | 'won' | 'lost'>(
    initialSnapshot?.phase ?? 'decide'
  );
  const [tempStep, setTempStep] = useState<0 | 1 | 2>(initialSnapshot?.tempStep ?? 0);
  const [tempCard, setTempCard] = useState<CardUnit | null>(initialSnapshot?.tempCard ?? null);
  const [ritualsThisWave, setRitualsThisWave] = useState(initialSnapshot?.ritualsThisWave ?? 0);
  const [oracleHint, setOracleHint] = useState<'swap' | 'keep' | null>(
    initialSnapshot?.oracleHint ?? null
  );
  const [showSurrenderModal, setShowSurrenderModal] = useState(false);

  // Visual Juice
  const [pops, setPops] = useState<FloatingPop[]>([]);
  const popIdRef = useRef(1);
  const [bossHitAnim, setBossHitAnim] = useState(false);
  const [playerHitAnim, setPlayerHitAnim] = useState(false);
  const [swapFlashIdx, setSwapFlashIdx] = useState<[number, number] | null>(null);
  const [logLine, setLogLine] = useState(
    initialSnapshot ? 'Pertarungan dilanjutkan dari titik simpan terakhir!' : boss.introLine
  );
  const [logTone, setLogTone] = useState<'info' | 'crit' | 'error'>('info');

  const finishedRef = useRef(false);
  const hpRef = useRef(initialSnapshot?.hp ?? initialHp);
  const shieldRef = useRef(initialSnapshot?.shield ?? 0);
  const bossHpRef = useRef(initialSnapshot?.bossHp ?? boss.maxHp);
  const bossShieldRef = useRef(initialSnapshot?.bossShield ?? 0);
  const scoreRef = useRef(initialSnapshot?.scoreGained ?? 0);

  const spawnPop = (target: 'player' | 'boss', text: string, tone: FloatingPop['tone']) => {
    const id = popIdRef.current++;
    setPops((prev) => [...prev, { id, target, text, tone }]);
    window.setTimeout(() => {
      setPops((prev) => prev.filter((p) => p.id !== id));
    }, 950);
  };

  // Auto-unfog cards as soon as scanner (j, j+1) touches them
  useEffect(() => {
    if (phase !== 'decide') return;
    if (cards[j]?.fogged || cards[j + 1]?.fogged) {
      sound.playSfx('card_flip');
      setCards((prev) =>
        prev.map((c, idx) => (idx === j || idx === j + 1 ? { ...c, fogged: false } : c))
      );
    }
  }, [j, phase, cards]);

  // Trigger win/loss callbacks once
  const triggerWin = (finalHp: number, extraScore: number, swapsNow: number, earlyNow: number, maxC: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('won');
    sound.playSfx('victory');
    window.setTimeout(() => {
      onBattleWin({
        remainingHp: finalHp,
        scoreGained: extraScore,
        swaps: swapsNow,
        earlyExits: earlyNow,
        maxCombo: maxC,
      });
    }, 1050);
  };

  const triggerLose = (scoreNow: number, swapsNow: number, earlyNow: number, maxC: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('lost');
    sound.playSfx('error');
    window.setTimeout(() => {
      onBattleLose({
        scoreGained: scoreNow,
        swaps: swapsNow,
        earlyExits: earlyNow,
        maxCombo: maxC,
      });
    }, 1050);
  };

  const dealDamageToBoss = (
    rawAmount: number,
    isCrit: boolean,
    nextScoreBonus: number,
    swapsNow: number,
    earlyNow: number,
    maxC: number
  ): boolean => {
    let remaining = rawAmount;
    let nextBossShield = bossShieldRef.current;
    if (nextBossShield > 0) {
      const absorbed = Math.min(nextBossShield, remaining);
      nextBossShield -= absorbed;
      remaining -= absorbed;
      bossShieldRef.current = nextBossShield;
      setBossShield(nextBossShield);
    }

    const nextBossHp = Math.max(0, bossHpRef.current - remaining);
    bossHpRef.current = nextBossHp;
    setBossHp(nextBossHp);
    setBossHitAnim(true);
    window.setTimeout(() => setBossHitAnim(false), 360);

    spawnPop('boss', isCrit ? `-${rawAmount} CRIT!` : `-${rawAmount}`, isCrit ? 'crit' : 'dmg');
    const scaledBonus = Math.round(nextScoreBonus * scoreMult);
    const newScore = scoreRef.current + scaledBonus;
    scoreRef.current = newScore;
    setScoreGained(newScore);

    if (nextBossHp <= 0) {
      setLogTone('crit');
      setLogLine(`${boss.name} tumbang! Gelombang algoritma mematahkan pertahanannya!`);
      triggerWin(hpRef.current, newScore + Math.round(150 * scoreMult), swapsNow, earlyNow, maxC);
      return true;
    }
    return false;
  };

  const dealDamageToPlayer = (rawAmount: number, reason: string) => {
    const reduced = hasRelic('ward_card') ? Math.max(1, Math.round(rawAmount * 0.65)) : rawAmount;
    let remaining = reduced;
    let nextShield = shieldRef.current;
    if (nextShield > 0) {
      const absorbed = Math.min(nextShield, remaining);
      nextShield -= absorbed;
      remaining -= absorbed;
      shieldRef.current = nextShield;
      setShield(nextShield);
      if (absorbed > 0) spawnPop('player', `-${absorbed} 🛡️`, 'shield');
    }

    const nextHp = Math.max(0, hpRef.current - remaining);
    hpRef.current = nextHp;
    setHp(nextHp);
    if (remaining > 0) {
      setPlayerHitAnim(true);
      window.setTimeout(() => setPlayerHitAnim(false), 360);
      spawnPop('player', `-${remaining} HP`, 'hit');
    }
    setLogTone('error');
    setLogLine(reason);

    if (nextHp <= 0) {
      triggerLose(scoreRef.current, totalSwaps, totalEarlyExits, maxCombo);
    }
  };

  const tickBossIntent = (delayBy = 0) => {
    if (finishedRef.current) return;
    if (delayBy > 0) {
      setBossCountdown((c) => Math.min(boss.attackCooldown + 1, c + delayBy));
      return;
    }
    setBossCountdown((prev) => {
      if (prev <= 1) {
        // Boss executes turn!
        window.setTimeout(() => {
          if (finishedRef.current) return;
          if (Math.random() < 0.28 && boss.stageNumber >= 3) {
            bossShieldRef.current += bossShieldGain;
            setBossShield(bossShieldRef.current);
            spawnPop('boss', `+${bossShieldGain} 🛡️`, 'shield');
            sound.playSfx('pass_lock');
            setLogTone('info');
            setLogLine(`${boss.name} memasang Tameng Batu (+${bossShieldGain} Perisai)!`);
          } else {
            sound.playSfx('error');
            // On deep Endless waves (6+), Boss attack can also shroud an upcoming unscanned card in fog!
            let extraFogMsg = '';
            if (boss.bossReFogOnAttack) {
              setCards((prevCards) => {
                const candidateIdx = prevCards.findIndex(
                  (c, idx) => idx > j + 1 && idx < lockedFrom && !c.fogged
                );
                if (candidateIdx < 0) return prevCards;
                return prevCards.map((c, idx) =>
                  idx === candidateIdx ? { ...c, fogged: true } : c
                );
              });
              extraFogMsg = ' + Kabut baru menutupi kartu di depan!';
            }
            dealDamageToPlayer(
              boss.attackDmg,
              `${boss.name} menyerang (${boss.attackDmg} DMG)!${extraFogMsg}`
            );
          }
        }, 120);
        return boss.attackCooldown;
      }
      return prev - 1;
    });
  };

  const startFreshDeckWave = (nextWave: number) => {
    const nextDir: SortDirection = boss.alternateDirection
      ? direction === 'asc'
        ? 'desc'
        : 'asc'
      : boss.direction;
    setDeckWave(nextWave);
    setDirection(nextDir);
    setCards(
      generateBattleDeck(
        boss.cardCount,
        nextDir,
        boss.nearlySortedChance,
        boss.fogCurseEnabled,
        nextWave * 17 + boss.stageNumber,
        fogCount
      )
    );
    setPassIndex(0);
    setJ(0);
    setLockedFrom(boss.cardCount);
    setSwappedInPass(false);
    setRitualsThisWave(0);
    setOracleHint(null);
    setPhase('decide');
    sound.playSfx('card_flip');
    setLogTone('info');
    setLogLine(
      `Dek Baru #${nextWave} terbuka! Arah sekarang: ${
        nextDir === 'asc' ? 'ASCENDING (Kecil → Besar)' : 'DESCENDING (Besar → Kecil)'
      }.`
    );
  };

  const n = cards.length;
  const leftCard = cards[j];
  const rightCard = cards[j + 1];
  const shouldSwap =
    leftCard && rightCard
      ? direction === 'asc'
        ? leftCard.value > rightCard.value
        : leftCard.value < rightCard.value
      : false;

  const comboBonusCalc = (c: number) => {
    const raw = Math.min(28, c * 2);
    return hasRelic('combo_crystal') ? Math.round(raw * 1.6) : raw;
  };

  const advanceStep = (
    nextCards: CardUnit[],
    nextSwappedInPass: boolean,
    nextCombo: number,
    nextMaxCombo: number,
    swapsNow: number
  ) => {
    setOracleHint(null);
    const lastJ = n - 2 - passIndex;
    const isEndOfPass = j >= lastJ;

    if (!isEndOfPass) {
      setJ(j + 1);
      setSwappedInPass(nextSwappedInPass);
      setPhase('decide');
      tickBossIntent(0);
      return;
    }

    // PASS COMPLETE -> FIRE BUBBLE BURST!
    sound.playSfx('pass_lock');
    const newLockedFrom = n - 1 - passIndex;
    setLockedFrom(newLockedFrom);
    setSwappedInPass(nextSwappedInPass);

    const lockedVal = nextCards[newLockedFrom].value;
    const burstDmg =
      18 +
      Math.round(lockedVal / 12) +
      comboBonusCalc(nextCombo) +
      (hasRelic('golem_core') ? 14 : 0);

    if (hasRelic('mana_lantern')) {
      setMana((m) => Math.min(8, m + 1));
    }

    // Bubble Burst stuns boss timer by +1 turn!
    tickBossIntent(1);

    const killed = dealDamageToBoss(
      burstDmg,
      false,
      45 + nextCombo * 5,
      swapsNow,
      totalEarlyExits,
      nextMaxCombo
    );
    if (killed) return;

    // Final pass of this deck finished? Deal fresh wave if boss still alive!
    if (passIndex >= n - 2) {
      setLockedFrom(0);
      setLogTone('crit');
      setLogLine(`Dek tersusun sempurna! Bubble Burst menghantam ${burstDmg} DMG! Menarik dek baru...`);
      window.setTimeout(() => {
        if (!finishedRef.current) startFreshDeckWave(deckWave + 1);
      }, 720);
      return;
    }

    // Should we offer the Early Exit window?
    const requireReadingSwapped = Boolean(boss.forcePassCheck || boss.stageNumber >= 5);
    if (!nextSwappedInPass || requireReadingSwapped) {
      setPhase('pass_check');
      setLogTone(!nextSwappedInPass ? 'crit' : 'info');
      setLogLine(
        !nextSwappedInPass
          ? `Pass ${passIndex + 1} selesai TANPA pertukaran (swapped = SALAH)! Aktifkan EARLY EXIT untuk Serangan Kritis!`
          : `Pass ${passIndex + 1} selesai (Bubble Burst ${burstDmg} DMG). Cek status koin swapped sebelum lanjut!`
      );
    } else {
      setPassIndex(passIndex + 1);
      setJ(0);
      setSwappedInPass(false);
      setPhase('decide');
      setLogTone('info');
      setLogLine(
        `Bubble Burst! Kartu ${lockedVal} terkunci dan menghantam ${burstDmg} DMG! Masuk Pass ${passIndex + 2}.`
      );
    }
  };

  const handleAction = (action: 'swap' | 'keep') => {
    if (phase !== 'decide' || finishedRef.current) return;
    const op = direction === 'asc' ? '>' : '<';

    if (action === 'swap') {
      if (!shouldSwap) {
        sound.playSfx('error');
        setCombo(0);
        dealDamageToPlayer(
          boss.backfireDmg,
          `Mantra Backfire! (${leftCard.value} dan ${rightCard.value} sudah benar untuk ${direction === 'asc' ? 'Ascending' : 'Descending'} — harusnya TETAP).`
        );
        return;
      }

      // Check if TEMP Ritual triggers (first tempQuota swaps per wave on TEMP stages)
      if (boss.tempRitualEnabled && ritualsThisWave < tempQuota) {
        sound.playSfx('compare');
        setPhase('temp_ritual');
        setTempStep(0);
        setTempCard(null);
        setLogTone('info');
        setLogLine(
          `Ritual Cawan TEMP! 1) Simpan ${leftCard.value} ke TEMP → 2) Geser ${rightCard.value} → 3) Tuang dari TEMP (+Perisai & +Mana!).`
        );
        return;
      }

      // Instant crisp swap
      const nextCards = [...cards];
      const tmp = nextCards[j];
      nextCards[j] = nextCards[j + 1];
      nextCards[j + 1] = tmp;
      setCards(nextCards);
      setSwapFlashIdx([j, j + 1]);
      window.setTimeout(() => setSwapFlashIdx(null), 410);

      const nextCombo = combo + 1;
      const nextMax = Math.max(maxCombo, nextCombo);
      const nextSwaps = totalSwaps + 1;
      setCombo(nextCombo);
      setMaxCombo(nextMax);
      setTotalSwaps(nextSwaps);
      setMana((m) => Math.min(8, m + 1));

      if (hasRelic('golden_temp')) {
        shieldRef.current += 5;
        setShield(shieldRef.current);
        spawnPop('player', '+5 🛡️', 'shield');
      }

      sound.playSfx('swap');
      // Small chip damage on swap keeps combat lively!
      const chip = 4 + Math.floor(comboBonusCalc(nextCombo) / 4);
      const killed = dealDamageToBoss(chip, false, 12, nextSwaps, totalEarlyExits, nextMax);
      if (killed) return;

      setLogTone('info');
      setLogLine(`Tukar (${leftCard.value} ↔ ${rightCard.value})! Kombo x${nextCombo} (+${chip} DMG).`);
      advanceStep(nextCards, true, nextCombo, nextMax, nextSwaps);
      return;
    }

    // action === 'keep'
    if (shouldSwap) {
      sound.playSfx('error');
      setCombo(0);
      dealDamageToPlayer(
        boss.backfireDmg,
        `Mantra Backfire! Karena ${leftCard.value} ${op} ${rightCard.value}, pasangan ini wajib DITUKAR!`
      );
      return;
    }

    const nextCombo = combo + 1;
    const nextMax = Math.max(maxCombo, nextCombo);
    setCombo(nextCombo);
    setMaxCombo(nextMax);
    setMana((m) => Math.min(8, m + 1));
    scoreRef.current += 8;
    setScoreGained(scoreRef.current);
    sound.playSfx('compare');
    setLogTone('info');
    setLogLine(`Tepat! (${leftCard.value}, ${rightCard.value}) tetap. Kombo x${nextCombo}, +1 Mana.`);
    advanceStep(cards, swappedInPass, nextCombo, nextMax, totalSwaps);
  };

  const handleTempStep = (step: 0 | 1 | 2) => {
    if (phase !== 'temp_ritual' || finishedRef.current) return;
    if (step !== tempStep) {
      sound.playSfx('error');
      setCombo(0);
      dealDamageToPlayer(
        Math.max(5, boss.backfireDmg - 2),
        'Urutan Cawan TEMP terbalik! Ikuti 1. temp = kiri → 2. kiri = kanan → 3. kanan = temp.'
      );
      return;
    }

    if (step === 0) {
      sound.playSfx('temp_store');
      setTempCard(leftCard);
      setTempStep(1);
    } else if (step === 1) {
      sound.playSfx('card_flip');
      setTempStep(2);
    } else {
      // Complete Ritual TEMP -> reward Shield + Mana (+ bonus DMG with Ritual Spark relic!)
      const nextCards = [...cards];
      const tmp = nextCards[j];
      nextCards[j] = nextCards[j + 1];
      nextCards[j + 1] = tmp;
      setCards(nextCards);
      setTempCard(null);
      setTempStep(0);
      setRitualsThisWave((r) => r + 1);
      setSwapFlashIdx([j, j + 1]);
      window.setTimeout(() => setSwapFlashIdx(null), 410);

      const nextCombo = combo + 1;
      const nextMax = Math.max(maxCombo, nextCombo);
      const nextSwaps = totalSwaps + 1;
      setCombo(nextCombo);
      setMaxCombo(nextMax);
      setTotalSwaps(nextSwaps);

      const shieldGain = 8 + (hasRelic('golden_temp') ? 5 : 0);
      shieldRef.current += shieldGain;
      setShield(shieldRef.current);
      setMana((m) => Math.min(8, m + 2));
      spawnPop('player', `+${shieldGain} 🛡️`, 'shield');
      sound.playSfx('swap');

      const ritualDmg = 10 + (hasRelic('ritual_spark') ? 16 : 0);
      const killed = dealDamageToBoss(ritualDmg, hasRelic('ritual_spark'), 30, nextSwaps, totalEarlyExits, nextMax);
      if (killed) return;

      setLogTone('crit');
      setLogLine(`Ritual TEMP Sempurna! +${shieldGain} Perisai, +2 Mana, & ${ritualDmg} DMG!`);
      advanceStep(nextCards, true, nextCombo, nextMax, nextSwaps);
    }
  };

  const handleEarlyExit = () => {
    if (phase !== 'pass_check' || finishedRef.current) return;
    if (swappedInPass) {
      sound.playSfx('error');
      setCombo(0);
      dealDamageToPlayer(
        boss.backfireDmg,
        'Gagal Early Exit! Koin swapped = BENAR (masih ada pertukaran di pass ini). Lanjut ke Pass berikutnya!'
      );
      return;
    }

    sound.playSfx('early_exit');
    const nextEarly = totalEarlyExits + 1;
    setTotalEarlyExits(nextEarly);
    setLockedFrom(0);

    const mult = hasRelic('crit_seal') ? 3.5 : 2.5;
    const critDmg = Math.round((24 + comboBonusCalc(combo)) * mult);

    if (hasRelic('crit_seal')) {
      hpRef.current = Math.min(playerMaxHp, hpRef.current + 18);
      setHp(hpRef.current);
      spawnPop('player', '+18 HP', 'heal');
    }

    const killed = dealDamageToBoss(critDmg, true, 120, totalSwaps, nextEarly, maxCombo);
    if (killed) return;

    setLogTone('crit');
    setLogLine(`EARLY EXIT CRIT! ${critDmg} DMG menghancurkan dek! Menarik dek baru...`);
    window.setTimeout(() => {
      if (!finishedRef.current) startFreshDeckWave(deckWave + 1);
    }, 780);
  };

  const handleContinuePass = () => {
    if (phase !== 'pass_check' || finishedRef.current) return;
    sound.playSfx('card_flip');
    setPassIndex(passIndex + 1);
    setJ(0);
    setSwappedInPass(false);
    setPhase('decide');
    setLogTone('info');
    setLogLine(`Masuk Pass ${passIndex + 2}. Koin swapped kembali ke SALAH.`);
  };

  // Active Mana Spells
  const castShieldSpell = () => {
    if (mana < 3 || finishedRef.current) return;
    sound.playSfx('temp_store');
    setMana((m) => m - 3);
    shieldRef.current += 18;
    setShield(shieldRef.current);
    spawnPop('player', '+18 🛡️', 'shield');
    setLogTone('info');
    setLogLine('Perisai Gelembung aktif! (+18 Perisai menahan serangan Boss).');
  };

  const castOracleSpell = () => {
    if (mana < 2 || phase !== 'decide' || finishedRef.current) return;
    sound.playSfx('compare');
    setMana((m) => m - 2);
    setCards((prev) => prev.map((c) => ({ ...c, fogged: false })));
    const hint = shouldSwap ? 'swap' : 'keep';
    setOracleHint(hint);
    setLogTone('crit');
    setLogLine(
      `Lensa Oracle! Semua kabut terbuka. Keputusan pasti untuk (${leftCard.value}, ${rightCard.value}): ${
        hint === 'swap' ? 'TUKAR!' : 'TETAP!'
      }`
    );
  };

  const castChaliceBlast = () => {
    if (mana < 5 || finishedRef.current) return;
    sound.playSfx('early_exit');
    setMana((m) => m - 5);
    const heal = 14;
    hpRef.current = Math.min(playerMaxHp, hpRef.current + heal);
    setHp(hpRef.current);
    spawnPop('player', `+${heal} HP`, 'heal');
    const killed = dealDamageToBoss(32, true, 40, totalSwaps, totalEarlyExits, maxCombo);
    if (!killed) {
      setLogTone('crit');
      setLogLine('Ledakan Cawan! 32 DMG langsung ke Boss & pulih +14 HP!');
    }
  };

  // Keyboard shortcuts (disabled when confirmation modal is open)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || finishedRef.current || showSurrenderModal) return;
      const k = e.key.toLowerCase();
      if (phase === 'decide') {
        if (k === 'a' || k === 'arrowleft') handleAction('swap');
        else if (k === 'd' || k === 'arrowright') handleAction('keep');
      } else if (phase === 'temp_ritual') {
        if (k === '1' || k === 'a') handleTempStep(0);
        else if (k === '2' || k === 's') handleTempStep(1);
        else if (k === '3' || k === 'd') handleTempStep(2);
      } else if (phase === 'pass_check') {
        if (k === 'a' || k === ' ') handleEarlyExit();
        else if (k === 'd' || k === 'enter') handleContinuePass();
      }
      if (phase === 'decide' || phase === 'pass_check') {
        if (k === '1') castShieldSpell();
        else if (k === '2') castOracleSpell();
        else if (k === '3') castChaliceBlast();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const buildSnapshot = (): SavedBattleSnapshot => ({
    hp: hpRef.current,
    shield: shieldRef.current,
    mana,
    bossHp: bossHpRef.current,
    bossShield: bossShieldRef.current,
    bossCountdown,
    combo,
    maxCombo,
    scoreGained: scoreRef.current,
    totalSwaps,
    totalEarlyExits,
    deckWave,
    direction,
    cards,
    passIndex,
    j,
    lockedFrom,
    swappedInPass,
    phase: phase === 'won' || phase === 'lost' ? 'decide' : phase,
    tempStep,
    tempCard,
    ritualsThisWave,
    oracleHint,
  });

  // Auto-save checkpoint on every live state change so refreshing/closing browser never loses run
  useEffect(() => {
    if (finishedRef.current || phase === 'won' || phase === 'lost') return;
    onAutoSave(buildSnapshot());
  }, [
    hp,
    shield,
    mana,
    bossHp,
    bossShield,
    bossCountdown,
    combo,
    scoreGained,
    deckWave,
    direction,
    cards,
    passIndex,
    j,
    lockedFrom,
    swappedInPass,
    phase,
    tempStep,
    ritualsThisWave,
  ]);

  const handleSaveQuitClick = () => {
    if (finishedRef.current || phase === 'won' || phase === 'lost') return;
    sound.playSfx('click');
    onSaveAndQuit(buildSnapshot());
  };

  const handleBackToBriefingClick = () => {
    if (finishedRef.current || phase === 'won' || phase === 'lost') return;
    sound.playSfx('click');
    onBackToBriefing(buildSnapshot());
  };

  const confirmSurrender = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setShowSurrenderModal(false);
    sound.playSfx('error');
    onSurrender({
      scoreGained: scoreRef.current,
      swaps: totalSwaps,
      earlyExits: totalEarlyExits,
      maxCombo,
    });
  };

  const hpPct = Math.max(0, Math.min(100, (hp / playerMaxHp) * 100));
  const bossHpPct = Math.max(0, Math.min(100, (bossHp / boss.maxHp) * 100));

  return (
    <main className="battle-viewport">
      {/* Top Combatants Strip: Mage vs Boss */}
      <section className="battle-hud ui-enter-1">
        {/* Player Panel */}
        <div className={`px-panel combatant-card ${playerHitAnim ? 'shake-hit' : ''}`}>
          <div className="pop-layer">
            {pops
              .filter((p) => p.target === 'player')
              .map((p) => (
                <span key={p.id} className={`floating-pop pop-${p.tone}`}>
                  {p.text}
                </span>
              ))}
          </div>
          <img
            src="./assets/animated/mage_guide.webp"
            alt="Code-Caster"
            className="pixel combatant-avatar"
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              <span className="font-pixel" style={{ color: '#ffe08a', fontSize: 'clamp(0.74rem, 1.25vh, 0.86rem)' }}>
                Code-Caster
              </span>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                {shield > 0 && (
                  <span className="px-badge px-badge-cyan" style={{ padding: '1px 6px', fontSize: '0.66rem' }}>
                    <Shield size={11} /> {shield}
                  </span>
                )}
                <span className="px-badge px-badge-gold" style={{ padding: '1px 6px', fontSize: '0.66rem' }}>
                  x{combo}
                </span>
              </div>
            </div>

            <div className="bar-track" style={{ marginTop: 4 }}>
              <div className="bar-fill bar-hp" style={{ width: `${hpPct}%` }} />
              <span className="bar-text">
                <Heart size={10} /> {hp} / {playerMaxHp}
              </span>
            </div>

            <div className="bar-track" style={{ marginTop: 4, height: 'clamp(13px, 1.8vh, 16px)' }}>
              <div className="bar-fill bar-mana" style={{ width: `${(mana / 8) * 100}%` }} />
              <span className="bar-text" style={{ fontSize: '0.64rem' }}>
                <Zap size={10} /> Mana {mana}/8
              </span>
            </div>

            {relics.length > 0 && (
              <div style={{ display: 'flex', gap: 3, marginTop: 4, flexWrap: 'wrap' }}>
                {relics.map((rid) => {
                  const r = getRelic(rid);
                  return (
                    <img
                      key={rid}
                      src={r.icon}
                      alt={r.name}
                      title={`${r.name}: ${r.description}`}
                      className="pixel relic-mini"
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Center Match Telemetry */}
        <div className="px-panel-gold battle-center-pill">
          <div className="font-pixel" style={{ fontSize: 'clamp(0.66rem, 1.05vh, 0.75rem)', color: '#ffe08a' }}>
            {boss.title}
          </div>
          <div className="font-pixel" style={{ fontSize: 'clamp(0.86rem, 1.45vh, 1.05rem)', color: '#3ae3ff', margin: '2px 0' }}>
            SKOR {(baseScore + scoreGained).toLocaleString('id-ID')}
          </div>
          <div style={{ display: 'flex', gap: 5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <span className="px-badge" style={{ padding: '1px 7px', fontSize: '0.66rem' }}>
              Pass {Math.min(passIndex + 1, n - 1)}/{n - 1}
            </span>
            <span
              className={`px-badge ${swappedInPass ? 'px-badge-gold' : 'px-badge-emerald'}`}
              style={{ padding: '1px 7px', fontSize: '0.66rem' }}
            >
              swapped: {swappedInPass ? 'BENAR' : 'SALAH'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 5, marginTop: 5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="px-btn px-btn-ghost px-btn-sm"
              style={{ padding: '3px 7px', fontSize: '0.65rem' }}
              onClick={handleBackToBriefingClick}
              title="Kembali ke Gulungan Materi babak ini tanpa kehilangan progres duel"
            >
              <ArrowLeft size={11} /> Materi
            </button>
            <button
              type="button"
              className="px-btn px-btn-cyan px-btn-sm"
              style={{ padding: '3px 8px', fontSize: '0.65rem' }}
              onClick={handleSaveQuitClick}
              title="Simpan progres duel saat ini dan kembali ke Layar Judul"
            >
              <Save size={11} /> Save &amp; Quit
            </button>
            <button
              type="button"
              className="px-btn px-btn-crimson px-btn-sm"
              style={{ padding: '3px 8px', fontSize: '0.65rem' }}
              onClick={() => {
                sound.playSfx('click');
                setShowSurrenderModal(true);
              }}
              title="Akhiri run sekarang dan catat skor saat ini"
            >
              <Flag size={11} /> Menyerah
            </button>
            <button
              type="button"
              className="px-btn px-btn-ghost px-btn-sm"
              style={{ padding: '3px 7px', fontSize: '0.65rem' }}
              onClick={onToggleMute}
              title={muted ? 'Nyalakan Audio' : 'Bisukan Audio'}
            >
              {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
            </button>
          </div>
        </div>

        {/* Boss Panel */}
        <div className={`px-panel combatant-card boss-side ${bossHitAnim ? 'shake-hit boss-flash' : ''}`}>
          <div className="pop-layer">
            {pops
              .filter((p) => p.target === 'boss')
              .map((p) => (
                <span key={p.id} className={`floating-pop pop-${p.tone}`}>
                  {p.text}
                </span>
              ))}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 5 }}>
              <span className="font-pixel" style={{ color: '#ff9ba3', fontSize: 'clamp(0.74rem, 1.25vh, 0.86rem)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {boss.name}
              </span>
              {bossShield > 0 && (
                <span className="px-badge px-badge-cyan" style={{ padding: '1px 6px', fontSize: '0.66rem' }}>
                  <Shield size={11} /> {bossShield}
                </span>
              )}
            </div>

            <div className="bar-track" style={{ marginTop: 4 }}>
              <div className="bar-fill bar-boss" style={{ width: `${bossHpPct}%` }} />
              <span className="bar-text">
                HP {bossHp} / {boss.maxHp}
              </span>
            </div>

            <div style={{ marginTop: 5, display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <span
                className={`px-badge ${bossCountdown <= 1 ? 'px-badge-crimson' : 'px-badge-gold'}`}
                style={{ padding: '2px 7px', fontSize: '0.66rem' }}
              >
                <Swords size={11} /> Serang {boss.attackDmg} DMG ({bossCountdown} aksi)
              </span>
            </div>
          </div>
          <img
            src={boss.sprite}
            alt={boss.name}
            className="pixel combatant-avatar"
          />
        </div>
      </section>

      {/* Main Arena Tabletop */}
      <section
        className="px-panel-gold arena-board ui-enter-2"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 46%, rgba(16, 22, 42, 0.34), rgba(8, 10, 20, 0.80)), url('./assets/animated/bg_arena.webp')",
        }}
      >
        <EmberParticles />
        {/* Active Direction Rule Strip */}
        <div style={{ position: 'relative', zIndex: 2, flexShrink: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span
            className={`px-badge ${direction === 'asc' ? 'px-badge-cyan' : 'px-badge-gold'}`}
            style={{ fontSize: 'clamp(0.66rem, 1.1vh, 0.77rem)', padding: '3px 9px' }}
          >
            {direction === 'asc'
              ? 'ATURAN: ASCENDING (Kecil → Besar | Tukar jika Kiri > Kanan)'
              : 'ATURAN: DESCENDING (Besar → Kecil | Tukar jika Kiri < Kanan)'}
          </span>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            <span className="px-badge" style={{ padding: '2px 7px', fontSize: '0.66rem' }}>{boss.cardCount} Kartu</span>
            {boss.tempRitualEnabled && (
              <span className="px-badge px-badge-cyan" style={{ padding: '2px 7px', fontSize: '0.66rem' }}>
                TEMP ({Math.max(0, tempQuota - ritualsThisWave)}/{tempQuota})
              </span>
            )}
            {boss.fogCurseEnabled && (
              <span className="px-badge px-badge-crimson" style={{ padding: '2px 7px', fontSize: '0.66rem' }}>Kabut x{fogCount}</span>
            )}
            {boss.alternateDirection && (
              <span className="px-badge px-badge-gold" style={{ padding: '2px 7px', fontSize: '0.66rem' }}>Arah Berganti</span>
            )}
            {boss.bossReFogOnAttack && (
              <span className="px-badge px-badge-crimson" style={{ padding: '2px 7px', fontSize: '0.66rem' }}>Serangan Kabut</span>
            )}
          </div>
        </div>

        {/* Cards Row (fluid auto-fit to card count & viewport height) */}
        <div
          className="cards-stage"
          style={{ position: 'relative', zIndex: 2, '--card-count': cards.length } as CSSProperties}
        >
          {cards.map((card, idx) => {
            const isLeft = (phase === 'decide' || phase === 'temp_ritual') && idx === j;
            const isRight = (phase === 'decide' || phase === 'temp_ritual') && idx === j + 1;
            const isLocked = idx >= lockedFrom;
            const isSwapFromRight = swapFlashIdx !== null && swapFlashIdx[0] === idx;
            const isSwapFromLeft = swapFlashIdx !== null && swapFlashIdx[1] === idx;

            let displayCard = card;
            let ghosted = false;
            if (phase === 'temp_ritual') {
              if (tempStep === 1 && isLeft) ghosted = true;
              if (tempStep === 2 && isLeft) displayCard = rightCard;
              if (tempStep === 2 && isRight) ghosted = true;
            }

            return (
              <div
                key={card.id}
                className={`card-slot card-deal ${isLeft || isRight ? 'slot-active' : ''}`}
                style={{ animationDelay: `${idx * 45}ms` }}
              >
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
                  className={`tcg-card ${isLeft ? 'active-left' : ''} ${isRight ? 'active-right' : ''} ${isLocked ? 'locked' : ''} ${ghosted ? 'ghosted' : ''} ${isSwapFromRight ? 'swap-from-right' : ''} ${isSwapFromLeft ? 'swap-from-left' : ''}`}
                >
                  {isLocked && (
                    <img src="./assets/animated/card_spell_seal.webp" alt="Terkunci" className="seal-stamp pixel" />
                  )}
                  {displayCard.fogged ? (
                    <img
                      src="./assets/animated/card_back.webp"
                      alt="Tertutup Kabut"
                      className="tcg-card-frame pixel"
                    />
                  ) : (
                    <>
                      <img
                        src="./assets/animated/card_front_frame.webp"
                        alt="Bingkai Kartu"
                        className="tcg-card-frame pixel"
                      />
                      <div className="tcg-card-window">
                        <img
                          src={spriteFor(displayCard.monster)}
                          alt={displayCard.monster}
                          className="tcg-card-sprite pixel"
                        />
                      </div>
                      <div className="tcg-card-ribbon">{displayCard.value}</div>
                    </>
                  )}
                </div>

                <span className={`index-pill ${isLeft ? 'ptr-j' : isRight ? 'ptr-j1' : ''}`}>
                  [{idx}]
                </span>
              </div>
            );
          })}
        </div>

        {/* Compact Unified Command Dock (Spells + TEMP Ritual + Mana Skills) */}
        <div className="battle-command-dock">
          {phase === 'temp_ritual' && (
            <div className="temp-tray" style={{ flexWrap: 'wrap', padding: '7px 12px' }}>
              <img src="./assets/animated/temp_chalice.webp" alt="Cawan TEMP" className="pixel" style={{ width: 44, height: 44 }} />
              <div>
                <div className="font-pixel" style={{ fontSize: '0.74rem', color: '#3ae3ff' }}>
                  Cawan TEMP: {tempCard ? tempCard.value : 'Kosong'}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#dfd0b4' }}>3 langkah → +8 🛡️ &amp; +2 ⚡</div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  className={`px-btn px-btn-sm ${tempStep === 0 ? 'px-btn-cyan' : 'px-btn-ghost'}`}
                  onClick={() => handleTempStep(0)}
                >
                  [1] temp = {leftCard?.value}
                </button>
                <button
                  type="button"
                  className={`px-btn px-btn-sm ${tempStep === 1 ? 'px-btn-gold' : 'px-btn-ghost'}`}
                  onClick={() => handleTempStep(1)}
                >
                  [2] kiri = {rightCard?.value}
                </button>
                <button
                  type="button"
                  className={`px-btn px-btn-sm ${tempStep === 2 ? 'px-btn-emerald' : 'px-btn-ghost'}`}
                  onClick={() => handleTempStep(2)}
                >
                  [3] kanan = temp
                </button>
              </div>
            </div>
          )}

          {phase === 'decide' && (
            <div className="spell-hand">
              <button
                type="button"
                className={`spell-card-btn ${oracleHint === 'swap' ? 'highlight-glow' : ''}`}
                onClick={() => handleAction('swap')}
              >
                <img src="./assets/animated/card_spell_swap.webp" alt="Tukar" className="pixel" />
                <div>
                  <div className="font-pixel" style={{ color: '#ffe28c', fontSize: 'clamp(0.76rem, 1.3vh, 0.86rem)' }}>
                    TUKAR [A]
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#c9b99a' }}>
                    Swap ({leftCard?.value} ↔ {rightCard?.value})
                  </div>
                </div>
              </button>

              <button
                type="button"
                className={`spell-card-btn ${oracleHint === 'keep' ? 'highlight-glow' : ''}`}
                onClick={() => handleAction('keep')}
              >
                <img src="./assets/animated/card_spell_seal.webp" alt="Tetap" className="pixel" />
                <div>
                  <div className="font-pixel" style={{ color: '#7df5c7', fontSize: 'clamp(0.76rem, 1.3vh, 0.86rem)' }}>
                    TETAP [D]
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#c9b99a' }}>
                    Sudah urut • +1 ⚡
                  </div>
                </div>
              </button>
            </div>
          )}

          {phase === 'pass_check' && (
            <div className="spell-hand">
              <button
                type="button"
                className={`spell-card-btn ${!swappedInPass ? 'highlight-glow' : ''}`}
                onClick={handleEarlyExit}
              >
                <img src="./assets/animated/card_spell_seal.webp" alt="Early Exit Crit" className="pixel" />
                <div>
                  <div className="font-pixel" style={{ color: '#7df5c7', fontSize: 'clamp(0.74rem, 1.25vh, 0.84rem)' }}>
                    EARLY EXIT CRIT [A]
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#c9b99a' }}>
                    {hasRelic('crit_seal') ? '3.5x + 18 HP' : '2.5x DMG'} (swapped = SALAH)
                  </div>
                </div>
              </button>

              <button
                type="button"
                className="spell-card-btn"
                onClick={handleContinuePass}
              >
                <img src="./assets/animated/card_spell_swap.webp" alt="Lanjut Pass" className="pixel" />
                <div>
                  <div className="font-pixel" style={{ color: '#ffe28c', fontSize: 'clamp(0.74rem, 1.25vh, 0.84rem)' }}>
                    Lanjut Pass {passIndex + 2} [D]
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#c9b99a' }}>
                    Jika swapped = BENAR
                  </div>
                </div>
              </button>
            </div>
          )}

          {(phase === 'decide' || phase === 'pass_check') && (
            <div className="mana-skills-bar">
              <button
                type="button"
                className="skill-tile-btn"
                disabled={mana < 3}
                onClick={castShieldSpell}
                title="Perisai +18 (3 Mana)"
              >
                <img src="./assets/animated/skill_shield.webp" alt="Perisai" className="pixel" />
                <span>[1] +18🛡️ (3⚡)</span>
              </button>
              <button
                type="button"
                className="skill-tile-btn"
                disabled={mana < 2 || phase !== 'decide'}
                onClick={castOracleSpell}
                title="Buka Kabut & Petunjuk Pasti (2 Mana)"
              >
                <img src="./assets/animated/skill_oracle.webp" alt="Lensa Oracle" className="pixel" />
                <span>[2] Oracle (2⚡)</span>
              </button>
              <button
                type="button"
                className="skill-tile-btn"
                disabled={mana < 5}
                onClick={castChaliceBlast}
                title="Ledakan 32 DMG + 14 HP (5 Mana)"
              >
                <img src="./assets/animated/skill_blast.webp" alt="Ledakan" className="pixel" />
                <span>[3] 32DMG+HP (5⚡)</span>
              </button>
            </div>
          )}
        </div>

        {/* Battle Log Strip */}
        <div
          className={`mentor-box ${
            logTone === 'error' ? 'error' : logTone === 'crit' ? 'success' : ''
          }`}
          style={{ flexShrink: 0, padding: 'clamp(5px, 0.7vh, 8px) 12px' }}
        >
          <Sparkles size={16} style={{ color: logTone === 'error' ? '#ff9ba3' : '#ffe28c', flexShrink: 0 }} />
          <div style={{ fontSize: 'clamp(0.73rem, 1.15vh, 0.82rem)', color: '#f5ebd2' }}>{logLine}</div>
        </div>
      </section>

      {/* Surrender Confirmation Modal */}
      {showSurrenderModal && (
        <div className="modal-backdrop" onClick={() => setShowSurrenderModal(false)}>
          <div
            className="px-panel-gold modal-box"
            style={{ maxWidth: 420, textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-pixel" style={{ margin: '0 0 8px', color: '#ff9ba3', fontSize: '1rem' }}>
              Yakin Ingin Menyerah?
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '0.83rem', color: '#dfd0b4' }}>
              Run ini akan langsung diakhiri (save-an dihapus), tetapi skor dan babak yang sudah
              kamu capai tetap dicatat ke Papan Rekor. Jika hanya ingin berhenti sementara, pilih{' '}
              <strong>Save &amp; Quit</strong>.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="px-btn px-btn-ghost px-btn-sm"
                onClick={() => {
                  sound.playSfx('click');
                  setShowSurrenderModal(false);
                }}
              >
                Lanjut Bertarung
              </button>
              <button
                type="button"
                className="px-btn px-btn-crimson px-btn-sm"
                onClick={confirmSurrender}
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
