import type { BossConfig, CardUnit, MonsterKind, RelicDef, RelicId, SortDirection } from '../types';

export const RELICS: RelicDef[] = [
  {
    id: 'golden_temp',
    name: 'Cawan TEMP Emas',
    rarity: 'Umum',
    description: 'Setiap pertukaran (Swap) yang benar otomatis menambah +5 Perisai.',
    icon: './assets/animated/temp_chalice.webp',
  },
  {
    id: 'combo_crystal',
    name: 'Kristal Kombo',
    rarity: 'Langka',
    description: 'Bonus damage dari Combo meningkat +60%. Makin panjang streak, makin sakit.',
    icon: './assets/animated/card_spell_swap.webp',
  },
  {
    id: 'crit_seal',
    name: 'Segel Early Exit',
    rarity: 'Epik',
    description: 'Early Exit saat swapped = SALAH memicu 3.5x CRIT dan memulihkan +18 HP.',
    icon: './assets/animated/card_spell_seal.webp',
  },
  {
    id: 'bubble_cloak',
    name: 'Jubah Gelembung',
    rarity: 'Umum',
    description: 'Max HP +25 dan langsung memulihkan +30 HP saat diambil.',
    icon: './assets/animated/slime_anomaly.webp',
  },
  {
    id: 'mana_lantern',
    name: 'Lentera Mana',
    rarity: 'Langka',
    description: 'Mulai tiap duel dengan 4 Mana dan +1 Mana ekstra setiap selesai 1 Pass.',
    icon: './assets/animated/wisp_anomaly.webp',
  },
  {
    id: 'golem_core',
    name: 'Inti Kristal Golem',
    rarity: 'Epik',
    description: 'Ledakan Bubble Burst di akhir setiap Pass memberi +14 Damage tambahan.',
    icon: './assets/animated/golem_boss.webp',
  },
  {
    id: 'ward_card',
    name: 'Perisai Kristal',
    rarity: 'Umum',
    description: 'Mengurangi damage serangan Boss dan Backfire sebesar 35%.',
    icon: './assets/animated/skill_shield.webp',
  },
  {
    id: 'ritual_spark',
    name: 'Ledakan Ritual',
    rarity: 'Langka',
    description: 'Menyelesaikan Ritual Cawan TEMP langsung menembakkan +16 Damage ke Boss.',
    icon: './assets/animated/skill_blast.webp',
  },
];

export function getRelic(id: RelicId): RelicDef {
  return RELICS.find((r) => r.id === id)!;
}

export const CAMPAIGN_STAGES: BossConfig[] = [
  {
    id: 'stage_1',
    stageNumber: 1,
    name: 'Slime Gelembung Rawa',
    title: 'Babak 1 • Gerbang Ascending',
    sprite: './assets/animated/slime_anomaly.webp',
    maxHp: 85,
    attackDmg: 10,
    attackCooldown: 5,
    backfireDmg: 8,
    cardCount: 4,
    direction: 'asc',
    tempRitualEnabled: false,
    fogCurseEnabled: false,
    nearlySortedChance: 0.25,
    introLine: 'Apungkan angka terbesar ke kanan (Ascending) untuk menembakkan Bubble Burst!',
    briefing: {
      topicBadge: 'Materi Babak 1 • Konsep Sorting & Ascending',
      heading: 'Mengurutkan Kecil → Besar (Bubble Sort Ascending)',
      explanation:
        'Bubble Sort bekerja dengan membandingkan dua kartu bersebelahan (data[j] dan data[j+1]) dari kiri ke kanan. Pada urutan Ascending, angka yang lebih besar terdorong selangkah demi selangkah ke kanan seperti gelembung udara naik ke permukaan.',
      keyRules: [
        'Jika kartu KIRI > kartu KANAN → pilih TUKAR (Swap).',
        'Jika kartu KIRI < kartu KANAN → pilih TETAP (Keep).',
        'Di akhir tiap 1 Pass, kartu terbesar terkunci di ujung kanan dan menembakkan Bubble Burst ke Boss!',
      ],
      exampleCode: 'Contoh Ascending: [7, 3, 5, 2]\n(7,3) 7 > 3 Tukar -> [3, 7, 5, 2]\n(7,5) 7 > 5 Tukar -> [3, 5, 7, 2]\n(7,2) 7 > 2 Tukar -> [3, 5, 2, 7]  <-- 7 terkunci di kanan!',
    },
  },
  {
    id: 'stage_2',
    stageNumber: 2,
    name: 'Slime Kembar Terbalik',
    title: 'Babak 2 • Arus Descending',
    sprite: './assets/animated/slime_anomaly.webp',
    maxHp: 115,
    attackDmg: 12,
    attackCooldown: 5,
    backfireDmg: 10,
    cardCount: 5,
    direction: 'desc',
    tempRitualEnabled: false,
    fogCurseEnabled: false,
    nearlySortedChance: 0.35,
    introLine: 'Arah terbalik! Di sini berlaku DESCENDING: tukar jika kartu kiri LEBIH KECIL dari kanan.',
    briefing: {
      topicBadge: 'Materi Babak 2 • Pengurutan Descending',
      heading: 'Membalik Arah: Besar → Kecil (Descending)',
      explanation:
        'Untuk kebutuhan seperti papan skor (leaderboard) atau peringkat nilai tertinggi, kita memakai urutan Descending. Cara kerja Bubble Sort tetap sama, cukup balik tanda perbandingannya saja.',
      keyRules: [
        'Aturan Descending: jika kartu KIRI < kartu KANAN → pilih TUKAR.',
        'Jika kartu KIRI > kartu KANAN → pilih TETAP.',
        'Setelah Pass 1 selesai, kartu TERKECIL yang akan terkunci di posisi paling kanan.',
      ],
      exampleCode: 'Contoh Descending: [78, 92, 65, 84]\n(78,92) 78 < 92 Tukar -> [92, 78, 65, 84]\n(78,65) 78 > 65 Tetap -> [92, 78, 65, 84]\n(65,84) 65 < 84 Tukar -> [92, 78, 84, 65]  <-- 65 terkunci!',
    },
  },
  {
    id: 'stage_3',
    stageNumber: 3,
    name: 'Lentera Cawan Memori',
    title: 'Babak 3 • Ritual Cawan TEMP',
    sprite: './assets/animated/wisp_anomaly.webp',
    maxHp: 145,
    attackDmg: 14,
    attackCooldown: 4,
    backfireDmg: 11,
    cardCount: 4,
    direction: 'asc',
    tempRitualEnabled: true,
    fogCurseEnabled: false,
    nearlySortedChance: 0.35,
    introLine: 'Kartu terkunci memori! Lakukan ritual 3 langkah lewat Cawan TEMP untuk bonus Perisai & Mana.',
    briefing: {
      topicBadge: 'Materi Babak 3 • Variabel Sementara (TEMP)',
      heading: 'Mengapa Menukar Data Wajib Memakai Variabel temp?',
      explanation:
        'Seperti menukar isi gelas teh (A) dan gelas sirup (B), menuang langsung A = B akan menimpa dan menghilangkan isi lama A. Komputer butuh satu wadah penampung sementara bernama temp.',
      keyRules: [
        'Langkah 1: temp = data[j] (amankan kartu kiri ke Cawan TEMP).',
        'Langkah 2: data[j] = data[j+1] (pindahkan kartu kanan ke slot kiri).',
        'Langkah 3: data[j+1] = temp (tuang nilai dari Cawan TEMP ke slot kanan).',
      ],
      exampleCode: 'Awal: A = 5, B = 2\n[1] temp = A   -> temp = 5  (aman di Cawan TEMP)\n[2] A = B      -> A = 2     (A diisi nilai B)\n[3] B = temp   -> B = 5     (B diisi dari temp -> tertukar!)',
    },
  },
  {
    id: 'stage_4',
    stageNumber: 4,
    name: 'Arwah Lentera Kabut',
    title: 'Babak 4 • Kutukan Kabut Rune',
    sprite: './assets/animated/wisp_anomaly.webp',
    maxHp: 175,
    attackDmg: 15,
    attackCooldown: 4,
    backfireDmg: 12,
    cardCount: 5,
    direction: 'desc',
    alternateDirection: true,
    tempRitualEnabled: false,
    fogCurseEnabled: true,
    nearlySortedChance: 0.45,
    introLine: 'Kabut menutupi kartu di depan! Tetap tenang, kartu terbuka otomatis saat dipindai (atau pakai Lensa Oracle).',
    briefing: {
      topicBadge: 'Materi Babak 4 • Iterasi (Pass) & Batas Pemindaian',
      heading: 'Mengapa Jumlah Perbandingan Berkurang 1 di Tiap Pass?',
      explanation:
        'Untuk n kartu, jumlah maksimum putaran adalah n - 1 Pass. Karena tiap Pass pasti mengunci 1 kartu baru di ujung kanan, Pass berikutnya tidak perlu lagi memeriksa kartu yang sudah tersegel.',
      keyRules: [
        'Untuk 5 kartu: Pass 1 = 4 cek, Pass 2 = 3 cek, Pass 3 = 2 cek, Pass 4 = 1 cek.',
        'Pada babak ini, arah urutan berganti (Descending ↔ Ascending) setiap dek baru dibuka — selalu cek strip aturan di atas meja!',
        'Kartu berkabut terbuka otomatis begitu pemindai (j, j+1) menyentuhnya, atau buka semua dengan Skill Lensa Oracle.',
      ],
      exampleCode: 'Batas perulangan dalam (j):\nPass 1 (pass=0): j = 0 .. n-2   (4 perbandingan)\nPass 2 (pass=1): j = 0 .. n-3   (3 perbandingan)\nRumus batas akhir tiap Pass: n - 2 - pass',
    },
  },
  {
    id: 'stage_5',
    stageNumber: 5,
    name: 'Golem Penjaga Optimasi',
    title: 'Babak 5 • Serangan Kritis Early Exit',
    sprite: './assets/animated/golem_boss.webp',
    maxHp: 215,
    attackDmg: 17,
    attackCooldown: 4,
    backfireDmg: 14,
    cardCount: 5,
    direction: 'asc',
    tempRitualEnabled: true,
    fogCurseEnabled: false,
    nearlySortedChance: 0.85,
    introLine: 'Dek kartu Golem ini hampir terurut! Tunggu satu Pass tanpa swap (swapped = SALAH), lalu hantam dengan EARLY EXIT CRIT!',
    briefing: {
      topicBadge: 'Materi Babak 5 • Optimasi Flag swapped (Early Exit)',
      heading: 'Berhenti Lebih Cepat Saat Data Sudah Rapi',
      explanation:
        'Tanpa optimasi, Bubble Sort tetap memutar semua n - 1 Pass meski data sudah urut. Dengan penanda logika swapped, komputer bisa mendeteksi kapan data sudah selesai lebih dini.',
      keyRules: [
        'Di awal tiap Pass, koin swapped = SALAH. Begitu ada 1 pertukaran, swapped berubah jadi BENAR.',
        'Jika 1 Pass penuh selesai dan swapped tetap SALAH → tekan EARLY EXIT CRIT untuk 2.5× Damage!',
        'Hati-hati: jika swapped = BENAR, data belum dijamin urut — wajib pilih Lanjut Pass.',
      ],
      exampleCode: 'Contoh hampir rapi: [10, 20, 40, 30, 50]\nPass 1: tukar (40,30) -> [10,20,30,40,50] (swapped = BENAR)\nPass 2: cek semua tanpa tukar             (swapped = SALAH)\n-> JIKA swapped == SALAH MAKA BERHENTI! (Hemat Pass 3 & 4)',
    },
  },
  {
    id: 'stage_6',
    stageNumber: 6,
    name: 'Naga Kristal Anomali',
    title: 'Final Boss • Puncak Menara Code-Caster',
    sprite: './assets/animated/boss_dragon.webp',
    maxHp: 280,
    attackDmg: 19,
    attackCooldown: 4,
    backfireDmg: 15,
    cardCount: 6,
    direction: 'asc',
    alternateDirection: true,
    tempRitualEnabled: true,
    fogCurseEnabled: true,
    nearlySortedChance: 0.55,
    introLine: 'Naga Kristal Anomali bangkit! Arah urutan berganti tiap gelombang, kabut aktif, dan Ritual TEMP menentukan kemenanganmu.',
    briefing: {
      topicBadge: 'Materi Babak 6 (Final) • Pseudocode Lengkap & Skala Data',
      heading: 'Struktur Nested Loop & Batas Efisiensi Bubble Sort',
      explanation:
        'Seluruh mekanik duel (Pass, indeks j, Cawan TEMP, dan Early Exit) tergabung dalam dua perulangan bersarang. Jumlah perbandingan maksimumnya tumbuh kuadratik: n × (n - 1) / 2.',
      keyRules: [
        '6 kartu melakukan maks 6 × 5 / 2 = 15 perbandingan; 1.000 data butuh 499.500 perbandingan (itulah sebabnya Bubble Sort ideal untuk data kecil/hampir urut).',
        'Kuasai seluruh mekanik sekaligus: Arah Berganti, Ritual TEMP, Kabut Rune, & Early Exit CRIT.',
      ],
      exampleCode: `UNTUK pass = 0 SAMPAI n - 2 LAKUKAN
  swapped = SALAH
  UNTUK j = 0 SAMPAI (n - 2 - pass) LAKUKAN
    JIKA data[j] > data[j+1] MAKA tukar(pakai temp); swapped = BENAR
  JIKA swapped == SALAH MAKA BERHENTI`,
    },
  },
];

export function getEndlessStage(waveIndex: number): BossConfig {
  const wave = waveIndex + 1;
  const spritePool = [
    { name: 'Slime Anomali', sprite: './assets/animated/slime_anomaly.webp' },
    { name: 'Lentera Spektral', sprite: './assets/animated/wisp_anomaly.webp' },
    { name: 'Rune Golem Kuno', sprite: './assets/animated/golem_boss.webp' },
    { name: 'Naga Kristal', sprite: './assets/animated/boss_dragon.webp' },
  ];
  const isBossWave = wave % 3 === 0;
  // Every 3rd wave forces Golem or Crystal Dragon as an Elite Boss!
  const pick = isBossWave
    ? spritePool[wave % 6 === 0 ? 3 : 2]
    : spritePool[waveIndex % spritePool.length];
  const dir: SortDirection = wave % 2 === 1 ? 'asc' : 'desc';

  const cardCount = wave === 1 ? 4 : wave <= 3 ? 5 : wave <= 7 ? 6 : 7;
  const attackCooldown = wave === 1 ? 5 : wave <= 4 ? 4 : wave <= 8 ? 3 : 2;
  const fogCount = wave < 3 ? 0 : wave <= 4 ? 1 : wave <= 7 ? 2 : 3;
  const tempRitualEnabled = wave >= 2;
  const tempRitualQuota = wave >= 7 ? 3 : 2;
  const scoreMultiplier = Number((1 + (wave - 1) * 0.15).toFixed(2));
  const tierLabel =
    wave <= 2
      ? 'Pemula'
      : wave <= 4
        ? 'Menengah'
        : wave <= 7
          ? 'Tinggi'
          : 'Overdrive';

  const activeThreats: string[] = [];
  if (tempRitualEnabled) activeThreats.push(`TEMP x${tempRitualQuota}`);
  if (fogCount > 0) activeThreats.push(`Kabut x${fogCount}`);
  if (wave >= 4) activeThreats.push('Arah Berganti');
  if (wave >= 6) activeThreats.push('Serangan Kabut');

  return {
    id: `endless_${wave}`,
    stageNumber: wave,
    name: isBossWave ? `${pick.name} [ELITE W${wave}]` : `${pick.name} Lv.${wave}`,
    title: `Endless • Wave ${wave} (${tierLabel} • Skor x${scoreMultiplier})`,
    sprite: pick.sprite,
    maxHp: 95 + wave * 36 + wave * wave * 4 + (isBossWave ? 45 : 0),
    attackDmg: Math.min(42, 10 + Math.floor(wave * 2.4) + (isBossWave ? 3 : 0)),
    attackCooldown,
    backfireDmg: Math.min(28, 8 + Math.floor(wave * 1.8)),
    cardCount,
    direction: dir,
    alternateDirection: wave >= 4,
    tempRitualEnabled,
    tempRitualQuota,
    fogCurseEnabled: fogCount > 0,
    fogCount,
    bossShieldGain: 14 + wave * 2,
    bossReFogOnAttack: wave >= 6,
    forcePassCheck: wave >= 4,
    scoreMultiplier,
    nearlySortedChance: Math.max(0.25, 0.65 - wave * 0.04),
    introLine:
      activeThreats.length > 0
        ? `Wave ${wave} (${cardCount} kartu, serang tiap ${attackCooldown} aksi): ${activeThreats.join(' • ')}.`
        : `Wave ${wave}: urutkan ${dir === 'asc' ? 'Ascending (kecil → besar)' : 'Descending (besar → kecil)'} untuk menyerang!`,
    briefing: {
      topicBadge: `Briefing Endless • Wave ${wave} (${tierLabel})`,
      heading: `Persiapan Menghadapi ${isBossWave ? `${pick.name} [ELITE]` : pick.name}`,
      explanation: `Pada Wave ${wave}, dek berisi ${cardCount} kartu (maks ${(cardCount * (cardCount - 1)) / 2} perbandingan per dek) dan Boss menyerang setiap ${attackCooldown} aksi.`,
      keyRules: [
        `Arah awal: ${dir === 'asc' ? 'ASCENDING (tukar jika kiri > kanan)' : 'DESCENDING (tukar jika kiri < kanan)'}${wave >= 4 ? ' — berganti arah tiap dek baru!' : '.'}`,
        tempRitualEnabled
          ? `Ritual Cawan TEMP aktif (${tempRitualQuota}×/dek): ikuti temp = kiri → kiri = kanan → kanan = temp.`
          : 'Gunakan akhir Pass (Bubble Burst) untuk menunda giliran serang Boss +1 aksi.',
        'Jika 1 Pass selesai tanpa pertukaran (swapped = SALAH), picu Early Exit CRIT untuk menumbangkan Boss cepat!',
      ],
      exampleCode: `Ringkasan Cepat Bubble Sort:\nAscending : JIKA kiri > kanan -> TUKAR\nDescending: JIKA kiri < kanan -> TUKAR\nSwap Aman : temp = kiri; kiri = kanan; kanan = temp\nEarly Exit: JIKA swapped == SALAH -> BERHENTI (CRIT!)`,
    },
  };
}

export function generateBattleDeck(
  count: number,
  direction: SortDirection,
  nearlySortedChance: number,
  fogCurseEnabled: boolean,
  waveSeed: number,
  fogCount = 1
): CardUnit[] {
  // Pick distinct random integers between 4 and 98
  const pool = new Set<number>();
  while (pool.size < count) {
    pool.add(Math.floor(Math.random() * 92) + 4);
  }
  const values = Array.from(pool);

  const isSorted = (arr: number[]) =>
    arr.every((v, i) => i === 0 || (direction === 'asc' ? arr[i - 1] <= v : arr[i - 1] >= v));

  if (Math.random() < nearlySortedChance) {
    values.sort((a, b) => (direction === 'asc' ? a - b : b - a));
    const swapsToMake = Math.random() < 0.6 ? 1 : 2;
    for (let s = 0; s < swapsToMake; s++) {
      const idx = Math.floor(Math.random() * (count - 1));
      const tmp = values[idx];
      values[idx] = values[idx + 1];
      values[idx + 1] = tmp;
    }
    if (isSorted(values)) {
      const tmp = values[0];
      values[0] = values[1];
      values[1] = tmp;
    }
  } else {
    for (let tries = 0; tries < 8; tries++) {
      for (let i = values.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [values[i], values[k]] = [values[k], values[i]];
      }
      if (!isSorted(values)) break;
    }
  }

  const sortedAsc = [...values].sort((a, b) => a - b);

  // Pick up to `fogCount` indices >= 2 so player can always see the starting pair (0,1)
  const fogSet = new Set<number>();
  if (fogCurseEnabled && fogCount > 0) {
    const candidates: number[] = [];
    for (let idx = 2; idx < count; idx++) candidates.push(idx);
    for (let i = candidates.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[k]] = [candidates[k], candidates[i]];
    }
    for (const cIdx of candidates.slice(0, Math.min(fogCount, candidates.length))) {
      fogSet.add(cIdx);
    }
  }

  return values.map((v, idx) => {
    const ratio = sortedAsc.indexOf(v) / Math.max(1, count - 1);
    const monster: MonsterKind = ratio <= 0.34 ? 'slime' : ratio <= 0.72 ? 'wisp' : 'golem';
    return {
      id: `deck_${waveSeed}_${idx}_${v}`,
      value: v,
      monster,
      fogged: fogSet.has(idx),
    };
  });
}

export function pickRelicChoices(owned: RelicId[], count = 3): RelicDef[] {
  const unowned = RELICS.filter((r) => !owned.includes(r.id));
  const source = unowned.length >= count ? [...unowned] : [...RELICS];
  for (let i = source.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [source[i], source[k]] = [source[k], source[i]];
  }
  return source.slice(0, count);
}
