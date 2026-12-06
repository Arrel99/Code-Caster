import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Swords } from 'lucide-react';
import { sound } from '../audio';
import { FantasyScroll } from './FantasyScroll';

interface StudyViewProps {
  alreadyCompleted: boolean;
  backLabel?: string;
  completeLabel?: string;
  onComplete: () => void;
  onStartAdventure: () => void;
  onBack: () => void;
}

interface ScrollLesson {
  id: number;
  badge: string;
  title: string;
  sprite: string;
  summary: string;
  points: string[];
  code?: string;
  checkQuestion: string;
  checkOptions: { label: string; correct: boolean; feedback: string }[];
}

const LESSONS: ScrollLesson[] = [
  {
    id: 1,
    badge: 'Gulungan 1 / 3 • Dasar Bubble Sort',
    title: 'Perbandingan Bersebelahan & Arah Urutan',
    sprite: './assets/animated/slime_anomaly.webp',
    summary:
      'Bubble Sort memeriksa dua kartu bersebelahan (kiri dan kanan) secara berulang dari kiri ke kanan, lalu menukarnya jika posisinya belum sesuai aturan.',
    points: [
      'Ascending (Kecil → Besar): tukar jika kartu kiri LEBIH BESAR dari kartu kanan (kiri > kanan). Nilai terbesar mengapung ke kanan.',
      'Descending (Besar → Kecil): tukar jika kartu kiri LEBIH KECIL dari kartu kanan (kiri < kanan). Nilai terkecil terdorong ke kanan.',
      'Di arena duel, memilih Tukar/Tetap dengan benar mengisi Mana & Kombo. Salah pilih memicu serangan balik (Backfire)!',
    ],
    code: 'Contoh Ascending: [7, 3, 5, 2]\nCek (7, 3) -> 7 > 3 -> TUKAR -> [3, 7, 5, 2]\nCek (7, 5) -> 7 > 5 -> TUKAR -> [3, 5, 7, 2]\nCek (7, 2) -> 7 > 2 -> TUKAR -> [3, 5, 2, 7]  (7 terkunci di kanan!)',
    checkQuestion: 'Paham? Jika aturan duel adalah ASCENDING (kecil → besar), kartu [9] di kiri dan [4] di kanan harus...',
    checkOptions: [
      {
        label: 'Tukar (Swap), karena 9 > 4',
        correct: true,
        feedback: 'Benar! Pada Ascending, angka kiri yang lebih besar harus bergeser ke kanan.',
      },
      {
        label: 'Tetap (Keep), karena 9 sudah di kiri',
        correct: false,
        feedback: 'Belum tepat. Pada Ascending, angka kecil harus berada di kiri (4 lalu 9), jadi wajib ditukar.',
      },
    ],
  },
  {
    id: 2,
    badge: 'Gulungan 2 / 3 • Mekanisme Swap & Pass',
    title: 'Cawan Variabel TEMP & Penguncian Akhir Pass',
    sprite: './assets/animated/temp_chalice.webp',
    summary:
      'Di memori komputer, menukar dua nilai tidak boleh langsung menulis kiri = kanan karena nilai lama di kiri akan tertimpa dan hilang. Kita butuh wadah sementara bernama temp (Cawan TEMP).',
    points: [
      '3 Langkah Swap Aman: (1) temp = kiri → (2) kiri = kanan → (3) kanan = temp.',
      '1 Pass adalah satu putaran pengecekan dari indeks awal sampai batas akhir kartu yang belum terkunci.',
      'Tiap selesai 1 Pass, kartu ujung kanan terkunci (memicu Bubble Burst!) dan jumlah perbandingan berkurang 1 di Pass berikutnya (maks n - 1 Pass).',
    ],
    code: 'Awal: A = 5, B = 2\n1. temp = A   -> temp = 5  (nilai 5 aman di Cawan TEMP)\n2. A = B      -> A = 2     (A diisi nilai B)\n3. B = temp   -> B = 5     (B diisi dari temp -> tertukar aman!)',
    checkQuestion: 'Mengapa saat menukar nilai A dan B kita wajib menyimpan nilai A ke Cawan TEMP terlebih dahulu?',
    checkOptions: [
      {
        label: 'Agar nilai lama A tidak tertimpa dan hilang saat A diisi nilai B',
        correct: true,
        feedback: 'Tepat! Tanpa temp, instruksi A = B langsung menghapus nilai asli A.',
      },
      {
        label: 'Agar jumlah kartu di meja bertambah satu',
        correct: false,
        feedback: 'Kurang tepat. Cawan temp hanya wadah sementara supaya data asli tidak hilang tertimpa.',
      },
    ],
  },
  {
    id: 3,
    badge: 'Gulungan 3 / 3 • Optimasi & Skala Data',
    title: 'Pseudocode, Flag Swapped (Early Exit) & Efisiensi',
    sprite: './assets/animated/card_spell_seal.webp',
    summary:
      'Bagaimana agar algoritma langsung berhenti jika deretan kartu ternyata sudah terurut sebelum mencapai Pass terakhir? Gunakan penanda (flag) bernama swapped.',
    points: [
      'Di awal tiap Pass, koin swapped disetel SALAH. Jika terjadi minimal 1 pertukaran, koin berubah jadi BENAR.',
      'Jika 1 Pass selesai dan swapped tetap SALAH, seluruh kartu sudah rapi! Algoritma langsung BERHENTI (Early Exit — 2.5x Critical Damage!).',
      'Efisiensi: perbandingan maksimum adalah n × (n - 1) / 2. Bubble Sort cocok untuk data kecil/hampir urut, tetapi lambat untuk data sangat besar.',
    ],
    code: `UNTUK pass = 0 SAMPAI n - 2 LAKUKAN
  swapped = SALAH
  UNTUK j = 0 SAMPAI (n - 2 - pass) LAKUKAN
    JIKA data[j] > data[j + 1] MAKA
      tukar(data[j], data[j + 1])  // pakai temp
      swapped = BENAR
  JIKA swapped == SALAH MAKA BERHENTI  // Early Exit!`,
    checkQuestion: 'Kapan kita boleh mengaktifkan Early Exit (BERHENTI dini)?',
    checkOptions: [
      {
        label: 'Saat 1 Pass penuh selesai tanpa satu pun pertukaran (swapped = SALAH)',
        correct: true,
        feedback: 'Sempurna! Tidak ada pertukaran dalam 1 Pass membuktikan seluruh data sudah terurut.',
      },
      {
        label: 'Kapan saja di tengah Pass meski swapped masih BENAR',
        correct: false,
        feedback: 'Belum tepat. Jika swapped = BENAR, masih ada perpindahan data sehingga belum pasti terurut.',
      },
    ],
  },
];

export function StudyView({
  alreadyCompleted,
  backLabel = 'Kembali',
  completeLabel = 'Lanjut ke Tutorial Interaktif',
  onComplete,
  onStartAdventure,
  onBack,
}: StudyViewProps) {
  const [step, setStep] = useState(0);
  const [passedSteps, setPassedSteps] = useState<boolean[]>(() =>
    alreadyCompleted ? [true, true, true] : [false, false, false]
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const lesson = LESSONS[step];
  const isStepPassed = passedSteps[step];
  const allDone = passedSteps.every(Boolean);

  const handleChooseOption = (opt: { correct: boolean; feedback: string }) => {
    setFeedback({ ok: opt.correct, text: opt.feedback });
    if (opt.correct) {
      sound.playSfx('pass_lock');
      const next = [...passedSteps];
      next[step] = true;
      setPassedSteps(next);
      if (next.every(Boolean)) {
        onComplete();
      }
    } else {
      sound.playSfx('error');
    }
  };

  const goStep = (idx: number) => {
    sound.playSfx('card_flip');
    setStep(idx);
    setFeedback(null);
  };

  return (
    <main className="screen-fit">
      <FantasyScroll maxWidth={1020}>
        {/* Top Header */}
        <div className="scroll-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="./assets/animated/mage_guide.webp"
              alt="Mentor"
              className="pixel"
              style={{
                width: 'clamp(42px, 5.8vh, 52px)',
                height: 'clamp(42px, 5.8vh, 52px)',
                background: '#2a180d',
                border: '2px solid #8b5a24',
                borderRadius: 6,
                padding: 2,
                flexShrink: 0,
              }}
            />
            <div>
              <div
                className="font-pixel scroll-title"
                style={{ fontSize: 'clamp(0.84rem, 1.65vh, 1.02rem)', display: 'flex', alignItems: 'center', gap: 7 }}
              >
                <img
                  src="./assets/animated/icon_scroll.webp"
                  alt="Gulungan"
                  className="pixel"
                  style={{ width: 24, height: 24 }}
                />
                Gulungan Pelatihan Bubble Sort
              </div>
              <div className="scroll-muted" style={{ fontSize: 'clamp(0.7rem, 1.2vh, 0.77rem)' }}>
                Pelajari 3 gulungan singkat &amp; jawab cek pemahaman untuk membuka arena duel.
              </div>
            </div>
          </div>

          <button
            type="button"
            className="px-btn px-btn-ghost px-btn-sm"
            onClick={() => {
              sound.playSfx('click');
              onBack();
            }}
          >
            <ArrowLeft size={14} /> {backLabel}
          </button>
        </div>

        {/* Scroll Step Indicator Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 'clamp(8px, 1.2vh, 12px)' }}>
          {LESSONS.map((l, idx) => {
            const unlocked = idx === 0 || passedSteps[idx - 1] || alreadyCompleted;
            return (
              <button
                key={l.id}
                type="button"
                disabled={!unlocked}
                onClick={() => goStep(idx)}
                className={`px-btn px-btn-sm ${
                  idx === step ? 'px-btn-gold' : passedSteps[idx] ? 'px-btn-emerald' : 'px-btn-ghost'
                }`}
              >
                <img
                  src="./assets/illustrations/icon_scroll.png"
                  alt=""
                  className="pixel"
                  style={{ width: 16, height: 16 }}
                />
                Gulungan {idx + 1}
                {passedSteps[idx] && <CheckCircle2 size={13} />}
              </button>
            );
          })}
        </div>

        {/* Parchment Lesson Body */}
        <div
          key={lesson.id}
          className="scroll-card scroll-page-flip"
          style={{
            padding: 'clamp(10px, 1.4vh, 15px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'clamp(7px, 1.1vh, 11px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <img
              src={lesson.sprite}
              alt={lesson.title}
              className="pixel"
              style={{
                width: 'clamp(54px, 7.6vh, 68px)',
                height: 'clamp(54px, 7.6vh, 68px)',
                background: '#26160e',
                border: '2px solid #8b5a24',
                borderRadius: 6,
                padding: 4,
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: 200 }}>
              <span className="scroll-badge scroll-badge-teal" style={{ marginBottom: 4 }}>
                {lesson.badge}
              </span>
              <h1
                className="font-pixel scroll-title"
                style={{ fontSize: 'clamp(0.86rem, 1.6vh, 1.02rem)' }}
              >
                {lesson.title}
              </h1>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: 'clamp(0.77rem, 1.3vh, 0.85rem)', color: '#2b170b', fontWeight: 500 }}>
            {lesson.summary}
          </p>

          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              color: '#3a2010',
              fontSize: 'clamp(0.74rem, 1.25vh, 0.81rem)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {lesson.points.map((pt) => (
              <li key={pt}>{pt}</li>
            ))}
          </ul>

          {lesson.code && (
            <pre
              className="code-panel"
              style={{
                margin: 0,
                padding: 'clamp(7px, 1.1vh, 11px)',
                fontSize: 'clamp(0.7rem, 1.18vh, 0.78rem)',
                color: '#9cf6ff',
                lineHeight: 1.5,
                whiteSpace: 'pre-wrap',
              }}
            >
              {lesson.code}
            </pre>
          )}

          {/* Mini Check */}
          <div className={`scroll-quiz-box ${isStepPassed ? 'passed' : ''}`}>
            <div
              className="font-pixel"
              style={{
                fontSize: '0.75rem',
                color: isStepPassed ? '#0f6a44' : '#7d1b14',
                marginBottom: 5,
              }}
            >
              {isStepPassed ? 'Cek Pemahaman Tuntas ✓' : 'Cek Pemahaman Singkat (Wajib dijawab untuk lanjut)'}
            </div>
            <div style={{ fontSize: 'clamp(0.76rem, 1.3vh, 0.83rem)', color: '#2b170b', fontWeight: 600, marginBottom: 8 }}>
              {lesson.checkQuestion}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {lesson.checkOptions.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  className={`scroll-quiz-opt ${isStepPassed && opt.correct ? 'correct' : ''}`}
                  onClick={() => handleChooseOption(opt)}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            {feedback && (
              <div
                style={{
                  marginTop: 7,
                  fontSize: '0.78rem',
                  color: feedback.ok ? '#0e6641' : '#9c1922',
                  fontWeight: 700,
                }}
              >
                {feedback.text}
              </div>
            )}
          </div>
        </div>

        {/* Footer Navigation */}
        <div
          style={{
            marginTop: 'clamp(8px, 1.3vh, 13px)',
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
            disabled={step === 0}
            onClick={() => goStep(step - 1)}
          >
            <ArrowLeft size={14} /> Sebelumnya
          </button>

          {step < LESSONS.length - 1 ? (
            <button
              type="button"
              className="px-btn px-btn-gold"
              disabled={!isStepPassed}
              onClick={() => goStep(step + 1)}
            >
              Buka Gulungan {step + 2} <ArrowRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              className="px-btn px-btn-emerald"
              disabled={!allDone}
              onClick={() => {
                sound.playSfx('victory');
                onStartAdventure();
              }}
            >
              <Swords size={16} /> {completeLabel} <ArrowRight size={15} />
            </button>
          )}
        </div>
      </FantasyScroll>
    </main>
  );
}
