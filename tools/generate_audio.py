"""
16-bit Fantasy RPG Chiptune Music & SFX Generator for Code-Caster: Bubble Duel.
Generates seamless looping BGM and retro pixel SFX as lightweight MP3 files.
"""

import math
import os
import random
import struct
import subprocess
import wave

SAMPLE_RATE = 44100
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "audio")
os.makedirs(OUT_DIR, exist_ok=True)


def note_freq(note: str) -> float:
    """Convert scientific pitch notation (e.g. 'A4', 'C#5', 'Bb3') to Hz."""
    if not note or note == "-":
        return 0.0
    names = {
        "C": -9, "C#": -8, "Db": -8,
        "D": -7, "D#": -6, "Eb": -6,
        "E": -5,
        "F": -4, "F#": -3, "Gb": -3,
        "G": -2, "G#": -1, "Ab": -1,
        "A": 0, "A#": 1, "Bb": 1,
        "B": 2,
    }
    if len(note) == 3:
        pitch, octave = note[:2], int(note[2])
    else:
        pitch, octave = note[0], int(note[1])
    semitones = names[pitch] + (octave - 4) * 12
    return 440.0 * (2.0 ** (semitones / 12.0))


def osc_pulse(phase: float, duty: float = 0.25) -> float:
    p = phase % 1.0
    return 1.0 if p < duty else -1.0


def osc_triangle(phase: float) -> float:
    p = phase % 1.0
    return 4.0 * abs(p - 0.5) - 1.0


def osc_sine(phase: float) -> float:
    return math.sin(2.0 * math.pi * phase)


def osc_saw(phase: float) -> float:
    return 2.0 * (phase % 1.0) - 1.0


def env_adsr(t: float, dur: float, a: float = 0.01, d: float = 0.08, s: float = 0.55, r: float = 0.05) -> float:
    if t < 0 or t >= dur:
        return 0.0
    if t < a:
        return t / max(a, 1e-6)
    if t < a + d:
        return 1.0 - (1.0 - s) * ((t - a) / max(d, 1e-6))
    release_start = max(a + d, dur - r)
    if t >= release_start:
        return s * max(0.0, 1.0 - (t - release_start) / max(dur - release_start, 1e-6))
    return s


def add_tone(
    buf: list[float],
    start_s: float,
    dur_s: float,
    freq: float,
    vol: float = 0.2,
    wave_type: str = "pulse25",
    adsr: tuple[float, float, float, float] = (0.01, 0.07, 0.5, 0.05),
    vibrato_hz: float = 0.0,
    vibrato_depth: float = 0.0,
    freq_end: float | None = None,
) -> None:
    if freq <= 0:
        return
    start_i = int(start_s * SAMPLE_RATE)
    n_samples = int(dur_s * SAMPLE_RATE)
    phase = 0.0
    a, d, s, r = adsr
    for i in range(n_samples):
        idx = start_i + i
        if idx < 0 or idx >= len(buf):
            continue
        t = i / SAMPLE_RATE
        f = freq
        if freq_end is not None:
            frac = i / max(n_samples - 1, 1)
            f = freq + (freq_end - freq) * frac
        if vibrato_hz > 0 and t > 0.08:
            f *= 1.0 + vibrato_depth * math.sin(2.0 * math.pi * vibrato_hz * t)
        phase += f / SAMPLE_RATE
        if wave_type == "pulse25":
            sample = osc_pulse(phase, 0.25)
        elif wave_type == "pulse12":
            sample = osc_pulse(phase, 0.125)
        elif wave_type == "square":
            sample = osc_pulse(phase, 0.5)
        elif wave_type == "triangle":
            sample = osc_triangle(phase)
        elif wave_type == "sine":
            sample = osc_sine(phase)
        elif wave_type == "flute":
            sample = 0.65 * osc_triangle(phase) + 0.35 * osc_sine(phase)
        elif wave_type == "harp":
            sample = 0.55 * osc_triangle(phase) + 0.30 * osc_pulse(phase, 0.25) + 0.15 * osc_sine(phase * 2.0)
        elif wave_type == "bell":
            sample = 0.55 * osc_sine(phase) + 0.30 * osc_sine(phase * 2.0) + 0.15 * osc_sine(phase * 3.0)
        else:
            sample = osc_saw(phase)
        buf[idx] += sample * vol * env_adsr(t, dur_s, a, d, s, r)


def add_percussion(buf: list[float], start_s: float, kind: str = "kick", vol: float = 0.25) -> None:
    rng = random.Random(int(start_s * 1000) + hash(kind))
    start_i = int(start_s * SAMPLE_RATE)
    if kind == "kick":
        dur = 0.11
        n = int(dur * SAMPLE_RATE)
        phase = 0.0
        for i in range(n):
            idx = start_i + i
            if 0 <= idx < len(buf):
                t = i / SAMPLE_RATE
                f = 135.0 * math.exp(-t * 28.0) + 42.0
                phase += f / SAMPLE_RATE
                buf[idx] += osc_triangle(phase) * vol * math.exp(-t * 24.0)
    elif kind == "snare":
        dur = 0.09
        n = int(dur * SAMPLE_RATE)
        for i in range(n):
            idx = start_i + i
            if 0 <= idx < len(buf):
                t = i / SAMPLE_RATE
                noise = rng.uniform(-1.0, 1.0)
                body = math.sin(2.0 * math.pi * 190.0 * t) * math.exp(-t * 40.0)
                buf[idx] += (0.7 * noise + 0.3 * body) * vol * math.exp(-t * 32.0)
    elif kind == "hat":
        dur = 0.035
        n = int(dur * SAMPLE_RATE)
        prev = 0.0
        for i in range(n):
            idx = start_i + i
            if 0 <= idx < len(buf):
                t = i / SAMPLE_RATE
                noise = rng.uniform(-1.0, 1.0)
                hp = noise - prev * 0.85
                prev = noise
                buf[idx] += hp * vol * math.exp(-t * 85.0)


def soft_lowpass(buf: list[float], alpha: float = 0.42) -> list[float]:
    """Gentle 1-pole lowpass so chiptune sounds warm like SNES/GBA hardware."""
    out = [0.0] * len(buf)
    y = 0.0
    for i, x in enumerate(buf):
        y = y + alpha * (x - y)
        out[i] = y
    return out


def save_mp3(buf: list[float], name: str, target_peak: float = 0.88, filter_alpha: float = 0.45) -> str:
    if filter_alpha < 1.0:
        buf = soft_lowpass(buf, filter_alpha)
    peak = max((abs(x) for x in buf), default=1.0)
    scale = target_peak / max(peak, 1e-6)
    wav_path = os.path.join(OUT_DIR, f"{name}.wav")
    mp3_path = os.path.join(OUT_DIR, f"{name}.mp3")

    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        pcm = bytearray()
        for x in buf:
            v = max(-1.0, min(1.0, x * scale))
            pcm += struct.pack("<h", int(v * 32767))
        wf.writeframes(pcm)

    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", wav_path, "-b:a", "128k", mp3_path],
        check=True,
    )
    os.remove(wav_path)
    return mp3_path


def build_bgm_academy() -> str:
    """Warm, whimsical 16-bit Wizard Academy / Tavern study loop (108 BPM, 16 bars)."""
    bpm = 108.0
    beat = 60.0 / bpm
    step = beat / 2.0  # eighth note
    total_bars = 16
    total_beats = total_bars * 4
    total_sec = total_beats * beat
    buf = [0.0] * int(total_sec * SAMPLE_RATE)

    # Chord progression (16 bars, D Major / B minor fantasy warmth)
    chords = [
        ("D3", ["D4", "F#4", "A4", "D5"]),
        ("A2", ["E4", "A4", "C#5", "E5"]),
        ("B2", ["D4", "F#4", "B4", "D5"]),
        ("G2", ["D4", "G4", "B4", "D5"]),
        ("D3", ["D4", "F#4", "A4", "D5"]),
        ("G2", ["D4", "G4", "B4", "D5"]),
        ("E2", ["E4", "G4", "B4", "E5"]),
        ("A2", ["E4", "A4", "C#5", "E5"]),
        ("B2", ["D4", "F#4", "B4", "D5"]),
        ("F#2", ["C#4", "F#4", "A4", "C#5"]),
        ("G2", ["D4", "G4", "B4", "D5"]),
        ("D3", ["D4", "F#4", "A4", "D5"]),
        ("G2", ["D4", "G4", "B4", "D5"]),
        ("D3", ["D4", "F#4", "A4", "F#5"]),
        ("E2", ["E4", "G4", "B4", "E5"]),
        ("A2", ["E4", "A4", "C#5", "A4"]),
    ]

    # Harp arpeggios & triangle bass
    arp_pattern = [0, 1, 2, 3, 2, 1, 2, 3]
    for bar_idx, (bass_note, chord_notes) in enumerate(chords):
        bar_start = bar_idx * 4 * beat
        # Bass on beats 1 and 3
        add_tone(buf, bar_start, beat * 1.8, note_freq(bass_note), vol=0.22, wave_type="triangle", adsr=(0.01, 0.1, 0.7, 0.15))
        add_tone(buf, bar_start + 2 * beat, beat * 1.7, note_freq(bass_note), vol=0.18, wave_type="triangle", adsr=(0.01, 0.1, 0.65, 0.15))
        # Harp eighth notes
        for s_i, idx in enumerate(arp_pattern):
            t0 = bar_start + s_i * step
            add_tone(buf, t0, step * 1.35, note_freq(chord_notes[idx]), vol=0.10, wave_type="harp", adsr=(0.005, 0.12, 0.25, 0.12))
        # Soft fantasy tavern percussion
        add_percussion(buf, bar_start, "kick", vol=0.10)
        add_percussion(buf, bar_start + 2 * beat, "hat", vol=0.05)
        add_percussion(buf, bar_start + 3 * beat, "hat", vol=0.04)

    # Flute/Ocarina style fantasy melody (note, duration in beats)
    melody = [
        ("A4", 1.0), ("D5", 1.5), ("E5", 0.5), ("F#5", 1.0),
        ("E5", 1.5), ("C#5", 0.5), ("A4", 2.0),
        ("B4", 1.0), ("D5", 1.0), ("F#5", 1.5), ("E5", 0.5),
        ("D5", 1.5), ("B4", 0.5), ("G4", 2.0),

        ("A4", 1.0), ("D5", 1.0), ("F#5", 1.0), ("A5", 1.0),
        ("G5", 1.5), ("F#5", 0.5), ("D5", 2.0),
        ("E5", 1.0), ("G5", 1.0), ("F#5", 1.0), ("E5", 1.0),
        ("E5", 2.5), ("-", 1.5),

        ("F#5", 1.5), ("E5", 0.5), ("D5", 1.0), ("B4", 1.0),
        ("C#5", 1.5), ("D5", 0.5), ("A4", 2.0),
        ("B4", 1.0), ("D5", 1.0), ("G5", 1.5), ("F#5", 0.5),
        ("F#5", 1.5), ("E5", 0.5), ("D5", 2.0),

        ("G5", 1.0), ("F#5", 1.0), ("E5", 1.0), ("D5", 1.0),
        ("F#5", 1.5), ("D5", 0.5), ("A4", 2.0),
        ("B4", 1.0), ("E5", 1.0), ("D5", 1.0), ("C#5", 1.0),
        ("D5", 3.0), ("-", 1.0),
    ]

    cur = 0.0
    for note, beats in melody:
        if note != "-":
            add_tone(
                buf,
                cur * beat,
                beats * beat * 0.94,
                note_freq(note),
                vol=0.22,
                wave_type="flute",
                adsr=(0.02, 0.08, 0.65, 0.12),
                vibrato_hz=5.2,
                vibrato_depth=0.006,
            )
        cur += beats

    return save_mp3(buf, "bgm_academy", target_peak=0.84, filter_alpha=0.42)


def build_bgm_duel() -> str:
    """Energetic 16-bit Fantasy Tactical Card Duel loop (126 BPM, A minor, 16 bars)."""
    bpm = 126.0
    beat = 60.0 / bpm
    step = beat / 2.0
    total_bars = 16
    total_sec = total_bars * 4 * beat
    buf = [0.0] * int(total_sec * SAMPLE_RATE)

    chords = [
        ("A2", ["A3", "C4", "E4", "A4"]),
        ("A2", ["A3", "C4", "E4", "G4"]),
        ("F2", ["F3", "A3", "C4", "F4"]),
        ("G2", ["G3", "B3", "D4", "G4"]),
        ("A2", ["A3", "C4", "E4", "A4"]),
        ("C3", ["C4", "E4", "G4", "C5"]),
        ("D2", ["D3", "F3", "A3", "D4"]),
        ("E2", ["E3", "G#3", "B3", "E4"]),
        ("F2", ["F3", "A3", "C4", "F4"]),
        ("G2", ["G3", "B3", "D4", "G4"]),
        ("E2", ["E3", "G3", "B3", "E4"]),
        ("A2", ["A3", "C4", "E4", "A4"]),
        ("D2", ["D3", "F3", "A3", "D4"]),
        ("F2", ["F3", "A3", "C4", "F4"]),
        ("E2", ["E3", "G#3", "B3", "E4"]),
        ("E2", ["E3", "G#3", "B3", "D4"]),
    ]

    for bar_idx, (bass, notes) in enumerate(chords):
        bar_start = bar_idx * 4 * beat
        # Driving RPG bass eighth notes
        for s_i in range(8):
            t0 = bar_start + s_i * step
            f_bass = note_freq(bass) * (2.0 if s_i % 2 == 1 else 1.0)
            add_tone(buf, t0, step * 0.85, f_bass, vol=0.19 if s_i % 2 == 0 else 0.13, wave_type="triangle", adsr=(0.005, 0.04, 0.6, 0.04))
            # Arpeggio backing
            n_ch = notes[s_i % 4]
            add_tone(buf, t0, step * 0.8, note_freq(n_ch), vol=0.08, wave_type="pulse12", adsr=(0.005, 0.05, 0.35, 0.04))

        # Crisp retro beat
        add_percussion(buf, bar_start + 0 * beat, "kick", vol=0.22)
        add_percussion(buf, bar_start + 1 * beat, "snare", vol=0.13)
        add_percussion(buf, bar_start + 2 * beat, "kick", vol=0.20)
        add_percussion(buf, bar_start + 2.5 * beat, "kick", vol=0.14)
        add_percussion(buf, bar_start + 3 * beat, "snare", vol=0.15)
        for h in range(8):
            add_percussion(buf, bar_start + h * step, "hat", vol=0.055 if h % 2 == 0 else 0.035)

    # Heroic chiptune lead
    melody = [
        ("E5", 0.5), ("A4", 0.5), ("C5", 0.5), ("E5", 1.0), ("D5", 0.5), ("C5", 0.5), ("B4", 0.5),
        ("A4", 1.0), ("C5", 1.0), ("E5", 1.5), ("-", 0.5),
        ("F5", 1.0), ("E5", 0.5), ("D5", 0.5), ("C5", 1.0), ("A4", 1.0),
        ("B4", 1.0), ("D5", 1.0), ("G5", 1.5), ("-", 0.5),

        ("E5", 0.5), ("A4", 0.5), ("C5", 0.5), ("E5", 1.0), ("G5", 0.5), ("F5", 0.5), ("E5", 0.5),
        ("G5", 1.5), ("E5", 0.5), ("C5", 2.0),
        ("D5", 1.0), ("F5", 1.0), ("A5", 1.0), ("F5", 1.0),
        ("E5", 2.5), ("-", 1.5),

        ("A5", 1.0), ("G5", 0.5), ("F5", 0.5), ("E5", 1.0), ("C5", 1.0),
        ("G5", 1.0), ("F5", 0.5), ("E5", 0.5), ("D5", 1.0), ("B4", 1.0),
        ("E5", 1.0), ("G5", 1.0), ("B5", 1.5), ("A5", 0.5),
        ("A5", 1.5), ("E5", 0.5), ("C5", 2.0),

        ("D5", 0.5), ("E5", 0.5), ("F5", 1.0), ("A5", 1.0), ("G5", 1.0),
        ("F5", 1.0), ("E5", 0.5), ("D5", 0.5), ("C5", 2.0),
        ("B4", 1.0), ("E5", 1.0), ("G#5", 1.0), ("B5", 1.0),
        ("A5", 1.5), ("G#5", 0.5), ("E5", 1.5), ("-", 0.5),
    ]

    cur = 0.0
    for note, beats in melody:
        if note != "-":
            add_tone(
                buf,
                cur * beat,
                beats * beat * 0.9,
                note_freq(note),
                vol=0.21,
                wave_type="pulse25",
                adsr=(0.008, 0.06, 0.55, 0.06),
                vibrato_hz=6.0,
                vibrato_depth=0.005,
            )
        cur += beats

    return save_mp3(buf, "bgm_duel", target_peak=0.84, filter_alpha=0.46)


def build_sfx_all() -> list[str]:
    paths = []

    # 1. Button click
    b = [0.0] * int(0.09 * SAMPLE_RATE)
    add_tone(b, 0.0, 0.055, 880.0, vol=0.45, wave_type="pulse25", adsr=(0.002, 0.02, 0.2, 0.03), freq_end=1180.0)
    paths.append(save_mp3(b, "sfx_click", filter_alpha=0.6))

    # 2. Card flip / draw
    b = [0.0] * int(0.18 * SAMPLE_RATE)
    add_percussion(b, 0.0, "hat", vol=0.25)
    add_tone(b, 0.015, 0.12, 340.0, vol=0.35, wave_type="triangle", adsr=(0.005, 0.04, 0.3, 0.05), freq_end=680.0)
    paths.append(save_mp3(b, "sfx_card_flip", filter_alpha=0.65))

    # 3. Compare scanner chime (two adjacent notes)
    b = [0.0] * int(0.28 * SAMPLE_RATE)
    add_tone(b, 0.0, 0.11, note_freq("E5"), vol=0.35, wave_type="bell", adsr=(0.004, 0.04, 0.3, 0.05))
    add_tone(b, 0.10, 0.15, note_freq("A5"), vol=0.38, wave_type="bell", adsr=(0.004, 0.05, 0.3, 0.07))
    paths.append(save_mp3(b, "sfx_compare", filter_alpha=0.7))

    # 4. Card swap arcane swirl
    b = [0.0] * int(0.42 * SAMPLE_RATE)
    for i, n in enumerate(["C5", "E5", "G5", "C6"]):
        add_tone(b, i * 0.065, 0.18, note_freq(n), vol=0.32, wave_type="harp", adsr=(0.004, 0.06, 0.3, 0.08))
    paths.append(save_mp3(b, "sfx_swap", filter_alpha=0.6))

    # 5. Temp chalice store (magical bubble pop + shimmer)
    b = [0.0] * int(0.35 * SAMPLE_RATE)
    add_tone(b, 0.0, 0.12, 380.0, vol=0.38, wave_type="sine", adsr=(0.005, 0.04, 0.4, 0.05), freq_end=820.0)
    add_tone(b, 0.09, 0.22, note_freq("G5"), vol=0.30, wave_type="bell", adsr=(0.005, 0.07, 0.35, 0.10))
    add_tone(b, 0.15, 0.18, note_freq("B5"), vol=0.25, wave_type="bell", adsr=(0.005, 0.06, 0.3, 0.08))
    paths.append(save_mp3(b, "sfx_temp_store", filter_alpha=0.65))

    # 6. Pass lock seal (golden crystal lock chord)
    b = [0.0] * int(0.65 * SAMPLE_RATE)
    add_tone(b, 0.0, 0.45, note_freq("D5"), vol=0.30, wave_type="bell", adsr=(0.005, 0.12, 0.4, 0.25))
    add_tone(b, 0.07, 0.45, note_freq("F#5"), vol=0.28, wave_type="bell", adsr=(0.005, 0.12, 0.4, 0.25))
    add_tone(b, 0.14, 0.48, note_freq("A5"), vol=0.32, wave_type="bell", adsr=(0.005, 0.12, 0.45, 0.28))
    add_tone(b, 0.21, 0.42, note_freq("D6"), vol=0.26, wave_type="bell", adsr=(0.005, 0.10, 0.35, 0.25))
    paths.append(save_mp3(b, "sfx_pass_lock", filter_alpha=0.65))

    # 7. Early Exit / Swapped False bonus burst
    b = [0.0] * int(0.75 * SAMPLE_RATE)
    for i, n in enumerate(["E5", "G#5", "B5", "E6", "G#6"]):
        add_tone(b, i * 0.06, 0.32, note_freq(n), vol=0.28, wave_type="pulse25", adsr=(0.004, 0.08, 0.35, 0.16))
    paths.append(save_mp3(b, "sfx_early_exit", filter_alpha=0.55))

    # 8. Error / Wrong move / Data overwrite warning
    b = [0.0] * int(0.36 * SAMPLE_RATE)
    add_tone(b, 0.0, 0.13, 190.0, vol=0.40, wave_type="square", adsr=(0.004, 0.03, 0.6, 0.04), freq_end=165.0)
    add_tone(b, 0.15, 0.18, 145.0, vol=0.42, wave_type="square", adsr=(0.004, 0.04, 0.6, 0.06), freq_end=115.0)
    paths.append(save_mp3(b, "sfx_error", filter_alpha=0.5))

    # 9. Victory fanfare (classic 16-bit RPG clear!)
    b = [0.0] * int(2.1 * SAMPLE_RATE)
    fanfare = [
        (0.00, 0.14, "D5"), (0.14, 0.14, "D5"), (0.28, 0.14, "D5"),
        (0.42, 0.36, "G5"), (0.78, 0.22, "F#5"), (1.00, 0.22, "G5"),
        (1.22, 0.78, "A5"),
    ]
    for st, dr, n in fanfare:
        add_tone(b, st, dr, note_freq(n), vol=0.30, wave_type="pulse25", adsr=(0.006, 0.06, 0.65, 0.12))
    # Harmony chord on final note
    add_tone(b, 1.22, 0.78, note_freq("D5"), vol=0.20, wave_type="triangle", adsr=(0.01, 0.1, 0.6, 0.2))
    add_tone(b, 1.22, 0.78, note_freq("F#5"), vol=0.18, wave_type="harp", adsr=(0.01, 0.1, 0.55, 0.2))
    add_tone(b, 1.22, 0.78, note_freq("D6"), vol=0.18, wave_type="bell", adsr=(0.01, 0.1, 0.5, 0.25))
    paths.append(save_mp3(b, "sfx_victory", filter_alpha=0.55))

    return paths


if __name__ == "__main__":
    p1 = build_bgm_academy()
    print("Generated:", p1)
    p2 = build_bgm_duel()
    print("Generated:", p2)
    for p in build_sfx_all():
        print("Generated:", p)
