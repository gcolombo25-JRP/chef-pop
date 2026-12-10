import { ProceduralBgm, type BgmMode } from './bgm';
import type { ItemType } from './types';

type AudioContextCtor = typeof AudioContext;

export interface AudioPrefs {
  bgmMuted: boolean;
  sfxMuted: boolean;
}

const AUDIO_PREFS_STORAGE_KEY = 'snappop_audio_prefs';

// F Major 펜타토닉 + 옥타브 상승 음계 (콤보 터뜨릴 때 경쾌한 음악적 쾌감)
const COMBO_SCALE_HZ: readonly number[] = [
  523.25, // C5
  587.33, // D5
  698.46, // F5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1396.91, // F6
  1567.98, // G6
];

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function loadAudioPrefs(): AudioPrefs {
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
    if (!raw) return { bgmMuted: false, sfxMuted: false };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      bgmMuted: Boolean(parsed.bgmMuted),
      sfxMuted: Boolean(parsed.sfxMuted),
    };
  } catch {
    return { bgmMuted: false, sfxMuted: false };
  }
}

function saveAudioPrefs(prefs: AudioPrefs): void {
  try {
    window.localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export class SoundManager {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly bgm = new ProceduralBgm();

  private prefs: AudioPrefs = loadAudioPrefs();
  private lastSplashAt = 0;
  private lastLaserAt = 0;
  private lastSpokenAt = 0;
  private koVoice: SpeechSynthesisVoice | null = null;
  private voicesBound = false;
  private voicesChangedHandler: (() => void) | null = null;

  public getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  public init(): void {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;

    if (!this.ctx) {
      this.ctx = new Ctor();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.14;
      this.compressor.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.prefs.sfxMuted ? 0.0001 : 0.9;
      this.sfxBus.connect(this.compressor);

      this.noiseBuffer = createNoiseBuffer(this.ctx);
      this.bgm.attach(this.ctx, this.compressor, this.noiseBuffer);
      this.bgm.setMuted(this.prefs.bgmMuted);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.initSpeechVoices();
  }

  private initSpeechVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    const pickKoreanVoice = () => {
      const voices = synth.getVoices();
      if (!voices.length) return;
      const koVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ko'));
      // 밝고 귀여운 톤에 어울리는 여성/경쾌한 한국어 음성을 우선 선택
      this.koVoice =
        koVoices.find((v) => /seohyeon|jimin|yuna|sunhi|heami|sora/i.test(v.name)) ??
        koVoices.find(
          (v) => /google/i.test(v.name) && !/injoon|bongjin|hyunsu|gookmin|male/i.test(v.name),
        ) ??
        koVoices.find((v) => !/injoon|bongjin|hyunsu|gookmin|male/i.test(v.name)) ??
        koVoices[0] ??
        null;
    };

    pickKoreanVoice();
    if (!this.voicesBound) {
      this.voicesBound = true;
      this.voicesChangedHandler = pickKoreanVoice;
      synth.addEventListener?.('voiceschanged', pickKoreanVoice);
    }
  }

  public cancelSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech synthesis errors
    }
  }

  /** 완성품 / 낙하 재료 이름 또는 레시피 완성 멘트를 한국어 음성으로 말해주기 */
  public speakIngredient(text: string, excited = false, priority = false): void {
    if (this.prefs.sfxMuted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const perfNow = performance.now();
    if (!priority && perfNow - this.lastSpokenAt < 420) return;
    this.lastSpokenAt = perfNow;

    try {
      const synth = window.speechSynthesis;
      if (!this.koVoice) {
        this.initSpeechVoices();
      }
      // 이전 음성이 밀리지 않도록 즉시 교체
      synth.cancel();

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ko-KR';
      if (this.koVoice) {
        utter.voice = this.koVoice;
      }
      // 귀엽고 발랄한 셰프 마스코트 느낌의 하이피치 & 경쾌한 속도
      utter.rate = priority ? 1.18 : excited ? 1.3 : 1.24;
      utter.pitch = priority ? 1.72 : excited ? 1.66 : 1.58;
      utter.volume = 0.96;
      synth.speak(utter);
    } catch {
      // ignore unsupported or blocked speech synthesis
    }
  }

  public setBgmMuted(muted: boolean): void {
    this.prefs.bgmMuted = muted;
    saveAudioPrefs(this.prefs);
    this.bgm.setMuted(muted);
  }

  public setSfxMuted(muted: boolean): void {
    this.prefs.sfxMuted = muted;
    saveAudioPrefs(this.prefs);
    if (muted) {
      this.cancelSpeech();
    }
    if (this.ctx && this.sfxBus) {
      const now = this.ctx.currentTime;
      this.sfxBus.gain.cancelScheduledValues(now);
      this.sfxBus.gain.setTargetAtTime(muted ? 0.0001 : 0.9, now, 0.02);
    }
  }

  public startBgm(): void {
    this.init();
    this.bgm.setMode('normal');
    this.bgm.start(this.prefs.bgmMuted);
  }

  public setBgmMode(mode: BgmMode, urgency = 0): void {
    this.bgm.setMode(mode, urgency);
  }

  public stopBgm(): void {
    this.bgm.stop();
  }

  public dispose(): void {
    this.bgm.detach();
    this.cancelSpeech();
    if (
      this.voicesBound &&
      this.voicesChangedHandler &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.removeEventListener?.('voiceschanged', this.voicesChangedHandler);
      this.voicesBound = false;
      this.voicesChangedHandler = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.compressor = null;
      this.sfxBus = null;
      this.noiseBuffer = null;
    }
  }

  private playToneAt(
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    vol: number,
    slideFreq: number | null = null,
  ): void {
    if (!this.ctx || !this.sfxBus || this.prefs.sfxMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (slideFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  private playNoiseAt(
    startTime: number,
    duration: number,
    vol: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd?: number,
    q = 1.4,
  ): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer || this.prefs.sfxMuted) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);

    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  /** 모바일 기기 진동 피드백 (지원 단말 전용) */
  public vibrate(pattern: number | number[]): void {
    if (this.prefs.sfxMuted) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported browsers
      }
    }
  }

  /** 비닐공 에어팝 발사음 ("퐁-쉭!") */
  public shoot(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.playToneAt(210, 'triangle', now, 0.095, 0.14, 590);
    this.playToneAt(420, 'sine', now + 0.01, 0.06, 0.06, 860);
    this.playNoiseAt(now, 0.065, 0.055, 'bandpass', 1800, 3800, 1.8);
  }

  /** 투명 비닐공 벽 반사음 ("뾱!") */
  public bounce(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.playToneAt(580, 'sine', now, 0.055, 0.09, 320);
    this.playToneAt(1180, 'triangle', now, 0.03, 0.04, 720);
  }

  /** 비닐공 착지음 (매칭 없이 붙을 때 부드러운 "톡!") */
  public stick(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.playToneAt(300, 'sine', now, 0.05, 0.08, 175);
    this.playNoiseAt(now, 0.025, 0.035, 'highpass', 2400);
  }

  /** 비닐 랩 톡 터짐 + 콤보별 펜타토닉 마림바 상승음 */
  public pop(combo: number): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    const idx = Math.max(0, Math.min(COMBO_SCALE_HZ.length - 1, combo - 1));
    const root = COMBO_SCALE_HZ[idx];

    // 1) 톡! 하고 비닐이 터지는 고역 스냅 노이즈
    this.playNoiseAt(now, 0.042, 0.12, 'bandpass', 3600, 1400, 2.2);
    // 2) 경쾌한 주 음정 + 5도/옥타브 반짝임
    this.playToneAt(root, 'triangle', now, 0.16, 0.16, root * 1.03);
    this.playToneAt(root * 1.5, 'sine', now + 0.025, 0.13, 0.085);
    this.playToneAt(root * 2, 'sine', now + 0.045, 0.1, 0.05);
    this.vibrate(12);
  }

  /** 공중 낙하 떼어짐 차임 ("차르르~") */
  public drop(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    const notes = [698.46, 880, 1046.5, 1396.91];
    notes.forEach((hz, i) => {
      this.playToneAt(hz, 'triangle', now + i * 0.045, 0.16, 0.11);
    });
  }

  /** 냄비 육수 속으로 풍덩 + 보글보글 치익! */
  public potSplash(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const perfNow = performance.now();
    if (perfNow - this.lastSplashAt < 65) return;
    this.lastSplashAt = perfNow;

    const now = this.ctx.currentTime;
    // 물방울 풍덩 (낮은 음에서 맑게 솟는 블립)
    this.playToneAt(230, 'sine', now, 0.095, 0.13, 620);
    this.playToneAt(440, 'sine', now + 0.04, 0.07, 0.075, 920);
    // 뜨거운 냄비 국물 치익~ 스팀 사운드
    this.playNoiseAt(now + 0.02, 0.11, 0.055, 'bandpass', 3400, 5200, 1.6);
  }

  /** 폭탄 터짐 ("콰앙-!") */
  public bomb(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.playToneAt(150, 'sine', now, 0.34, 0.28, 34);
    this.playToneAt(95, 'sawtooth', now, 0.24, 0.12, 30);
    this.playNoiseAt(now, 0.36, 0.22, 'lowpass', 1600, 180, 0.9);
    this.vibrate(35);
  }

  /** 관통 레이저 ("찌지직-슝!") */
  public laser(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const perfNow = performance.now();
    if (perfNow - this.lastLaserAt < 55) return;
    this.lastLaserAt = perfNow;

    const now = this.ctx.currentTime;
    this.playToneAt(1120, 'sawtooth', now, 0.18, 0.1, 260);
    this.playToneAt(1148, 'triangle', now, 0.16, 0.08, 310);
    this.playNoiseAt(now, 0.1, 0.06, 'bandpass', 4200, 1500, 3.0);
  }

  /** 피버 타임 돌입 팡파르 */
  public fever(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    const notes = [698.46, 880, 1046.5, 1318.51, 1567.98, 1396.91];
    notes.forEach((hz, i) => {
      this.playToneAt(hz, 'triangle', now + i * 0.055, 0.22, 0.14);
      this.playToneAt(hz * 0.5, 'sine', now + i * 0.055, 0.2, 0.07);
    });
  }

  /** 발사대 구슬 교체 ("찰칵!") */
  public swap(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    this.playToneAt(460, 'sine', now, 0.045, 0.09, 540);
    this.playToneAt(690, 'triangle', now + 0.035, 0.06, 0.09, 820);
  }

  /** 아이템별 충전 완료 소리 (폭탄 / 무지개 / 레이저 구분) */
  public itemGain(itemType?: ItemType): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (itemType === 'bomb') {
      // 폭탄: 묵직한 저음 펌프 + 힘찬 상승 차임
      this.playToneAt(165, 'triangle', now, 0.14, 0.18, 95);
      this.playToneAt(523.25, 'triangle', now + 0.06, 0.11, 0.15);
      this.playToneAt(783.99, 'sine', now + 0.13, 0.2, 0.16);
    } else if (itemType === 'laser') {
      // 레이저: 날카로운 전자 스윕 + 하이 핑
      this.playToneAt(640, 'sawtooth', now, 0.14, 0.08, 2100);
      this.playToneAt(1760, 'sine', now + 0.09, 0.12, 0.14);
      this.playToneAt(2349.32, 'sine', now + 0.16, 0.2, 0.14);
    } else if (itemType === 'rainbow') {
      // 무지개: 반짝이는 5음 아르페지오
      const notes = [1046.5, 1174.66, 1318.51, 1567.98, 2093.0];
      notes.forEach((hz, i) => {
        this.playToneAt(hz, 'sine', now + i * 0.045, i === 4 ? 0.22 : 0.1, 0.14);
      });
    } else {
      this.playToneAt(1046.5, 'sine', now, 0.1, 0.16);
      this.playToneAt(1318.51, 'triangle', now + 0.055, 0.12, 0.16);
      this.playToneAt(1567.98, 'triangle', now + 0.11, 0.14, 0.17);
      this.playToneAt(2093.0, 'sine', now + 0.17, 0.24, 0.15);
    }
  }

  /** 특수탄 발사대 장착 파워업 (크고 또렷한 장착음) */
  public itemEquip(itemType?: ItemType): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (itemType === 'bomb') {
      this.playToneAt(185, 'triangle', now, 0.14, 0.34, 420);
      this.playToneAt(523.25, 'triangle', now + 0.045, 0.14, 0.28);
      this.playToneAt(783.99, 'sine', now + 0.09, 0.2, 0.3);
    } else if (itemType === 'laser') {
      this.playToneAt(760, 'sawtooth', now, 0.12, 0.2, 2200);
      this.playToneAt(1567.98, 'triangle', now + 0.05, 0.14, 0.26);
      this.playToneAt(2349.32, 'sine', now + 0.095, 0.2, 0.28);
    } else {
      this.playToneAt(587.33, 'triangle', now, 0.1, 0.28, 880);
      this.playToneAt(880, 'triangle', now + 0.045, 0.12, 0.28);
      this.playToneAt(1318.51, 'sine', now + 0.09, 0.2, 0.3);
    }
  }

  /** 레시피 요리 완성 축하 팡파르 */
  public recipeComplete(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((hz, i) => {
      const t = now + i * 0.065;
      const dur = i === fanfare.length - 1 ? 0.36 : 0.16;
      this.playToneAt(hz, 'triangle', t, dur, 0.15);
      this.playToneAt(hz * 1.5, 'sine', t + 0.015, dur * 0.8, 0.07);
    });
    this.vibrate([20, 35, 35]);
  }

  /** 올클리어 축하 팡파르 */
  public allClear(): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((hz, i) => {
      this.playToneAt(hz, 'triangle', now + i * 0.06, 0.26, 0.14);
    });
  }

  /** 20초 / 10초 진입 시 키친 벨 긴급 재촉 경고음 ("땡땡!") */
  public urgentWarning(isCritical = false): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    const base = isCritical ? 1174.66 : 987.77;
    this.playToneAt(base, 'triangle', now, 0.14, 0.16);
    this.playToneAt(base * 1.5, 'sine', now, 0.12, 0.09);
    this.playToneAt(base * 1.12, 'triangle', now + 0.13, 0.2, 0.17);
    this.playToneAt(base * 1.68, 'sine', now + 0.13, 0.18, 0.09);
  }

  /**
   * 마지막 20초 카운트다운 재촉음
   * - 20~11초: 교차 틱-톡 키친 타이머
   * - 10~1초: 피치가 올라가는 긴박한 경고 비프 + 심장박동 베이스
   */
  public urgentTick(secLeft: number): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;

    if (secLeft > 10) {
      const high = secLeft % 2 === 0 ? 860 : 700;
      this.playToneAt(high, 'triangle', now, 0.045, 0.075, high * 0.78);
      this.playNoiseAt(now, 0.02, 0.03, 'highpass', 3200);
    } else {
      const ratio = (11 - Math.max(1, secLeft)) / 10; // 0.1 ~ 1.0
      const beepHz = 880 + ratio * 420;
      // 1) 심장 두근거림 저음
      this.playToneAt(110, 'sine', now, 0.09, 0.16, 48);
      // 2) 날카로운 재촉 카운트다운 비프
      this.playToneAt(beepHz, 'triangle', now, 0.07, 0.12 + ratio * 0.04, beepHz * 0.92);
      // 5초 이하일 땐 0.18초 뒤 반박자 서브 심박 추가 ("두근-두근!")
      if (secLeft <= 5) {
        this.playToneAt(95, 'sine', now + 0.18, 0.075, 0.11, 45);
        this.playToneAt(beepHz * 1.15, 'sine', now + 0.18, 0.05, 0.07);
      }
    }
  }

  /** 종료 징글 (신기록 시 축하 팡파르 / 일반 종료 시 비스트로 종지) */
  public gameOver(isNewRecord: boolean): void {
    if (!this.ctx || this.prefs.sfxMuted) return;
    const now = this.ctx.currentTime;
    if (isNewRecord) {
      const fanfare = [587.33, 698.46, 880, 1046.5, 1396.91];
      fanfare.forEach((hz, i) => {
        this.playToneAt(hz, 'triangle', now + i * 0.08, i === fanfare.length - 1 ? 0.45 : 0.18, 0.14);
      });
    } else {
      const cadence = [783.99, 698.46, 659.25, 523.25];
      cadence.forEach((hz, i) => {
        this.playToneAt(hz, 'triangle', now + i * 0.1, i === cadence.length - 1 ? 0.38 : 0.16, 0.11);
      });
    }
  }
}
