export type GameMode = 'campaign' | 'endless';
export type SortDirection = 'asc' | 'desc';
export type MonsterKind = 'slime' | 'wisp' | 'golem';

export type RelicId =
  | 'golden_temp'
  | 'combo_crystal'
  | 'crit_seal'
  | 'bubble_cloak'
  | 'mana_lantern'
  | 'golem_core'
  | 'ward_card'
  | 'ritual_spark';

export interface RelicDef {
  id: RelicId;
  name: string;
  rarity: 'Umum' | 'Langka' | 'Epik';
  description: string;
  icon: string;
}

export interface StageBriefing {
  topicBadge: string;
  heading: string;
  explanation: string;
  keyRules: string[];
  exampleCode: string;
}

export interface BossConfig {
  id: string;
  stageNumber: number;
  name: string;
  title: string;
  sprite: string;
  maxHp: number;
  attackDmg: number;
  attackCooldown: number; // steps before boss acts
  backfireDmg: number;
  cardCount: number;
  direction: SortDirection;
  alternateDirection?: boolean; // swaps Asc <-> Desc on new deck waves
  tempRitualEnabled: boolean; // requires 3-step TEMP ritual on early swaps
  tempRitualQuota?: number; // how many swaps require TEMP per deck wave (default 2)
  fogCurseEnabled: boolean; // hides upcoming cards face-down until scanned
  fogCount?: number; // number of fogged cards per deck (default 1)
  bossShieldGain?: number; // shield gained when boss defends (default 14)
  bossReFogOnAttack?: boolean; // wave 6+: boss can re-fog an unscanned card on attack
  forcePassCheck?: boolean; // require reading swapped coin at end of every pass
  scoreMultiplier?: number; // endless wave score scaling
  nearlySortedChance: number; // chance to deal a nearly-sorted deck (Early Exit setups!)
  introLine: string;
  briefing: StageBriefing;
}

export interface CardUnit {
  id: string;
  value: number;
  monster: MonsterKind;
  fogged?: boolean;
}

export interface FloatingPop {
  id: number;
  target: 'player' | 'boss';
  text: string;
  tone: 'dmg' | 'crit' | 'shield' | 'heal' | 'hit';
}

export interface RunState {
  mode: GameMode;
  stageIndex: number; // 0-based
  playerHp: number;
  playerMaxHp: number;
  score: number;
  relics: RelicId[];
  totalSwaps: number;
  totalEarlyExits: number;
  maxCombo: number;
  bossesDefeated: number;
}

export interface SavedBattleSnapshot {
  hp: number;
  shield: number;
  mana: number;
  bossHp: number;
  bossShield: number;
  bossCountdown: number;
  combo: number;
  maxCombo: number;
  scoreGained: number;
  totalSwaps: number;
  totalEarlyExits: number;
  deckWave: number;
  direction: SortDirection;
  cards: CardUnit[];
  passIndex: number;
  j: number;
  lockedFrom: number;
  swappedInPass: boolean;
  phase: 'decide' | 'temp_ritual' | 'pass_check';
  tempStep: 0 | 1 | 2;
  tempCard: CardUnit | null;
  ritualsThisWave: number;
  oracleHint: 'swap' | 'keep' | null;
}

export interface SavedRunData {
  savedAt: string;
  screenKind: 'battle' | 'draft';
  run: RunState;
  battleSnapshot?: SavedBattleSnapshot;
  draftClearedTitle?: string;
  draftChoiceIds?: RelicId[];
}

export interface HighScoreEntry {
  id: string;
  mode: GameMode;
  score: number;
  stageReached: number;
  victory: boolean;
  surrendered?: boolean;
  relicCount: number;
  date: string;
}
