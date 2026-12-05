export type BgmTrack = 'academy' | 'duel' | 'none';
export type SfxName =
  | 'click'
  | 'card_flip'
  | 'compare'
  | 'swap'
  | 'temp_store'
  | 'pass_lock'
  | 'early_exit'
  | 'error'
  | 'victory';

const BGM_URLS: Record<Exclude<BgmTrack, 'none'>, string> = {
  academy: './assets/audio/bgm_academy.mp3',
  duel: './assets/audio/bgm_duel.mp3',
};

const SFX_URLS: Record<SfxName, string> = {
  click: './assets/audio/sfx_click.mp3',
  card_flip: './assets/audio/sfx_card_flip.mp3',
  compare: './assets/audio/sfx_compare.mp3',
  swap: './assets/audio/sfx_swap.mp3',
  temp_store: './assets/audio/sfx_temp_store.mp3',
  pass_lock: './assets/audio/sfx_pass_lock.mp3',
  early_exit: './assets/audio/sfx_early_exit.mp3',
  error: './assets/audio/sfx_error.mp3',
  victory: './assets/audio/sfx_victory.mp3',
};

class SoundManager {
  private bgmAudio: HTMLAudioElement | null = null;
  private currentTrack: BgmTrack = 'none';
  private muted: boolean = false;
  private bgmVolume: number = 0.28;
  private sfxVolume: number = 0.55;
  private unlocked: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('bubble_duel_muted');
      if (saved === '1') this.muted = true;
    } catch {
      // ignore storage restrictions
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.currentTrack !== 'none' && !this.muted) {
      this.playBgm(this.currentTrack);
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('bubble_duel_muted', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.bgmAudio) {
      if (this.muted) {
        this.bgmAudio.pause();
      } else {
        this.bgmAudio.volume = this.bgmVolume;
        this.bgmAudio.play().catch(() => {});
      }
    }
    return this.muted;
  }

  public playBgm(track: BgmTrack): void {
    if (track === 'none') {
      this.currentTrack = 'none';
      if (this.bgmAudio) {
        this.bgmAudio.pause();
        this.bgmAudio = null;
      }
      return;
    }

    if (this.currentTrack === track && this.bgmAudio) {
      if (!this.muted && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
      return;
    }

    this.currentTrack = track;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }

    const audio = new Audio(BGM_URLS[track]);
    audio.loop = true;
    audio.volume = this.bgmVolume;
    this.bgmAudio = audio;

    if (!this.muted) {
      audio.play().catch(() => {
        // Will auto-resume once user clicks anywhere via unlock()
      });
    }
  }

  public playSfx(name: SfxName): void {
    if (this.muted) return;
    try {
      const audio = new Audio(SFX_URLS[name]);
      audio.volume = this.sfxVolume;
      audio.play().catch(() => {});
    } catch {
      // ignore playback issues
    }
  }
}

export const sound = new SoundManager();
