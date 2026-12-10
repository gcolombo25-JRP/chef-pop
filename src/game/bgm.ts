export type BgmMode = 'normal' | 'urgent' | 'critical' | 'fever';

interface MidiNoteEvent {
  note: number; // MIDI note number
  dur: number; // in 16th-note steps
  vel?: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * 16마디(128스텝, 16분음표 기준) 오리지널 "Chef Pop Bistro Groove" 멜로디 (F Major / Electro-Swing Bistro)
 * null은 쉼표, 숫자는 MIDI 음높이
 */
const MELODY_PATTERN: readonly (MidiNoteEvent | null)[] = (() => {
  const arr: (MidiNoteEvent | null)[] = new Array(128).fill(null);

  const put = (step: number, note: number, dur = 2, vel = 0.85) => {
    arr[step] = { note, dur, vel };
  };

  // === Section A (Bars 1-4: Fmaj7 -> D7 -> Gm7 -> C9) ===
  // Bar 1 (Fmaj7: F5, A5, C6)
  put(0, 77, 2, 0.9); // F5
  put(3, 81, 2, 0.85); // A5
  put(6, 84, 2, 0.95); // C6
  put(8, 81, 2, 0.8); // A5
  put(10, 79, 2, 0.8); // G5
  put(12, 77, 2, 0.85); // F5
  put(14, 76, 2, 0.75); // E5

  // Bar 2 (D7: F#5, A5, D6)
  put(16, 74, 3, 0.9); // D5
  put(20, 78, 2, 0.85); // F#5
  put(22, 81, 2, 0.92); // A5
  put(24, 86, 3, 0.95); // D6
  put(28, 84, 2, 0.82); // C6
  put(30, 81, 2, 0.8); // A5

  // Bar 3 (Gm7: Bb5, D6, G5)
  put(32, 79, 2, 0.9); // G5
  put(35, 82, 2, 0.88); // Bb5
  put(38, 86, 2, 0.95); // D6
  put(40, 84, 2, 0.85); // C6
  put(42, 82, 2, 0.82); // Bb5
  put(44, 81, 2, 0.8); // A5
  put(46, 79, 2, 0.78); // G5

  // Bar 4 (C9: E5 -> G5 -> Bb5 -> A5 -> G5)
  put(48, 76, 2, 0.88); // E5
  put(51, 79, 2, 0.85); // G5
  put(54, 82, 3, 0.95); // Bb5
  put(58, 81, 2, 0.85); // A5
  put(60, 79, 2, 0.85); // G5
  put(62, 76, 2, 0.8); // E5

  // === Section B (Bars 5-8: Am7 -> D7 -> Gm7 -> C7#5 -> turnaround) ===
  // Bar 5 (Am7: playful bouncy kitchen syncopation)
  put(64, 81, 2, 0.92); // A5
  put(66, 84, 2, 0.88); // C6
  put(68, 88, 3, 0.98); // E6
  put(72, 86, 2, 0.85); // D6
  put(74, 84, 2, 0.85); // C6
  put(76, 81, 2, 0.82); // A5
  put(78, 84, 2, 0.85); // C6

  // Bar 6 (D7: bright chromatic grace lift)
  put(80, 86, 2, 0.95); // D6
  put(83, 85, 1, 0.72); // C#6
  put(84, 86, 2, 0.92); // D6
  put(86, 81, 2, 0.85); // A5
  put(88, 78, 2, 0.85); // F#5
  put(90, 81, 2, 0.85); // A5
  put(92, 84, 3, 0.92); // C6

  // Bar 7 (Gm7 -> Bbm6 nostalgic-playful turn)
  put(96, 82, 2, 0.92); // Bb5
  put(99, 86, 2, 0.92); // D6
  put(102, 89, 3, 1.0); // F6
  put(106, 88, 2, 0.88); // E6
  put(108, 86, 2, 0.86); // D6
  put(110, 82, 2, 0.84); // Bb5

  // Bar 8 (C9 -> F5 lead-in)
  put(112, 84, 2, 0.94); // C6
  put(114, 82, 2, 0.85); // Bb5
  put(116, 81, 2, 0.86); // A5
  put(118, 79, 2, 0.88); // G5
  put(120, 76, 2, 0.85); // E5
  put(122, 79, 2, 0.88); // G5
  put(124, 84, 2, 0.95); // C6
  put(126, 79, 2, 0.82); // G5

  return arr;
})();

/**
 * 8마디(128스텝) 워킹 펑크 베이스 라인 (매 4스텝/2스텝마다 통통 튀는 베이스)
 */
const BASS_PATTERN: readonly (number | null)[] = (() => {
  const arr: (number | null)[] = new Array(128).fill(null);
  // 8마디 코드별 16스텝 베이스 (F, D7, Gm, C7, Am, D7, Gm, C7)
  const bars: readonly (readonly [number, number][])[] = [
    // Bar 1: F
    [
      [0, 41],
      [4, 48],
      [8, 45],
      [12, 48],
      [14, 49],
    ],
    // Bar 2: D7
    [
      [0, 50],
      [4, 45],
      [8, 42],
      [12, 45],
      [14, 46],
    ],
    // Bar 3: Gm7
    [
      [0, 43],
      [4, 50],
      [8, 46],
      [12, 50],
      [14, 48],
    ],
    // Bar 4: C9
    [
      [0, 48],
      [4, 43],
      [8, 46],
      [12, 43],
      [14, 40],
    ],
    // Bar 5: Am7
    [
      [0, 45],
      [4, 52],
      [8, 48],
      [12, 52],
      [14, 51],
    ],
    // Bar 6: D7
    [
      [0, 50],
      [4, 45],
      [8, 42],
      [12, 45],
      [14, 46],
    ],
    // Bar 7: Gm7
    [
      [0, 43],
      [4, 50],
      [8, 46],
      [12, 49],
      [14, 47],
    ],
    // Bar 8: C7 turnaround
    [
      [0, 48],
      [4, 43],
      [6, 45],
      [8, 46],
      [12, 48],
      [14, 40],
    ],
  ];

  bars.forEach((bar, barIdx) => {
    const base = barIdx * 16;
    for (const [offset, note] of bar) {
      arr[base + offset] = note;
    }
  });
  return arr;
})();

/**
 * 8마디 오프비트 코드 컴핑 (비스트로 재즈-팝 느낌)
 */
const BAR_CHORDS: readonly (readonly number[])[] = [
  [65, 69, 72, 76], // Fmaj7
  [62, 66, 69, 72], // D7
  [62, 65, 67, 70], // Gm7
  [64, 67, 70, 74], // C9
  [64, 67, 69, 72], // Am7
  [62, 66, 69, 72], // D7
  [62, 65, 67, 70], // Gm7
  [64, 68, 70, 74], // C7#5
];

const FEVER_ARP_OFFSETS: readonly number[] = [0, 1, 2, 3, 2, 1, 3, 2];

export class ProceduralBgm {
  private ctx: AudioContext | null = null;
  private output: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private timerId: number | null = null;
  private isPlaying = false;
  private muted = false;
  private mode: BgmMode = 'normal';
  private urgency = 0; // 0 (여유) ~ 1 (타임아웃 직전)
  private nextStepTime = 0;
  private currentStep = 0;

  public attach(ctx: AudioContext, destination: AudioNode, noiseBuffer: AudioBuffer): void {
    if (this.ctx === ctx && this.output) return;
    this.ctx = ctx;
    this.noiseBuffer = noiseBuffer;
    this.output = ctx.createGain();
    this.output.gain.value = 0.24;
    this.output.connect(destination);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.output) return;
    const now = this.ctx.currentTime;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(muted ? 0.0001 : 0.24, now, 0.04);
    if (!muted && this.isPlaying) {
      this.nextStepTime = Math.max(this.nextStepTime, now + 0.04);
    }
  }

  public setMode(mode: BgmMode, urgency = 0): void {
    this.mode = mode;
    this.urgency = Math.max(0, Math.min(1, urgency));
  }

  public start(muted: boolean): void {
    if (!this.ctx || !this.output) return;
    this.setMuted(muted);

    if (this.isPlaying) return;
    this.isPlaying = true;
    this.currentStep = 0;
    this.nextStepTime = this.ctx.currentTime + 0.06;

    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public detach(): void {
    this.stop();
    this.ctx = null;
    this.output = null;
    this.noiseBuffer = null;
  }

  private getBpm(): number {
    // 20초 이하로 내려갈수록 템포를 점진적으로 가속해 플레이어를 몰아붙임
    if (this.mode === 'fever') return 144 + this.urgency * 14;
    if (this.mode === 'critical') return 148 + this.urgency * 14;
    if (this.mode === 'urgent') return 136 + this.urgency * 12;
    return 124;
  }

  private scheduler(): void {
    if (!this.ctx || !this.isPlaying) return;
    if (this.muted) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
      return;
    }
    // 백그라운드 탭 복귀 시 밀린 노트가 한꺼번에 생성되는 AudioNode 폭주 방지
    if (this.ctx.currentTime - this.nextStepTime > 0.35) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }
    const lookaheadSec = 0.12;

    while (this.nextStepTime < this.ctx.currentTime + lookaheadSec) {
      this.scheduleStep(this.currentStep, this.nextStepTime);

      const secondsPer16th = 60 / this.getBpm() / 4;
      // 가벼운 스윙 감각 (짝수/홀수 16분음표 미세 스윙)
      const swing = this.currentStep % 2 === 0 ? 1.12 : 0.88;
      this.nextStepTime += secondsPer16th * swing;
      this.currentStep = (this.currentStep + 1) % 128;
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.output) return;

    const stepInBar = step % 16;
    const barIdx = Math.floor(step / 16);
    const chord = BAR_CHORDS[barIdx];
    const stepSec = 60 / this.getBpm() / 4;

    // 1. 주 멜로디 (마림바 + 우드 실로폰 톤)
    const mel = MELODY_PATTERN[step];
    if (mel) {
      this.playMarimba(
        midiToFreq(mel.note),
        time,
        mel.dur * stepSec * 1.15,
        (mel.vel ?? 0.85) * 0.22,
      );
    }

    // 2. 워킹 펑크 베이스
    const bassNote = BASS_PATTERN[step];
    if (bassNote !== null) {
      this.playBass(midiToFreq(bassNote), time, stepSec * 2.2, 0.26);
    }

    // 3. 비스트로 오프비트 코드 컴핑 (박자 2, 6, 10, 14 등)
    if (stepInBar === 2 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
      const chordVol = this.mode === 'fever' ? 0.065 : 0.05;
      this.playChordStab(chord, time, stepSec * 1.5, chordVol);
    }

    // 4. 피버 타임 또는 마지막 10초(critical) 긴장감 16분 신스 레이어
    if (this.mode === 'fever' && step % 2 === 0) {
      const arpNote = chord[FEVER_ARP_OFFSETS[(step / 2) % FEVER_ARP_OFFSETS.length]] + 12;
      this.playSparkleArp(midiToFreq(arpNote), time, stepSec * 1.4, 0.075);
    } else if (this.mode === 'critical' && stepInBar % 4 === 2) {
      const tensionNote = chord[3] + 12;
      this.playSparkleArp(midiToFreq(tensionNote), time, stepSec * 0.9, 0.055);
    }

    // 5. 키친 퍼커션 (킥, 우든스푼 스네어, 소금통 셰이커 하이햇)
    if (
      stepInBar === 0 ||
      stepInBar === 8 ||
      (this.mode !== 'normal' && stepInBar === 10) ||
      (this.mode === 'critical' && (stepInBar === 4 || stepInBar === 12))
    ) {
      this.playKick(time, this.mode === 'critical' ? 0.34 : 0.3);
    }
    if (stepInBar === 4 || stepInBar === 12) {
      this.playWoodSnare(time, 0.14);
    }
    if (stepInBar % 2 === 0 || this.mode !== 'normal') {
      const isOff = stepInBar % 4 === 2;
      this.playShaker(time, isOff ? 0.065 : 0.032, isOff ? 0.055 : 0.028);
    }
  }

  private playMarimba(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.output) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);

    // 마림바 특유의 빠른 4배음(2옥타브 위) 어택
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 4, time);
    overGain.gain.setValueAtTime(0.18, time);
    overGain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + Math.max(0.08, dur));

    osc1.connect(gain);
    osc2.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.output);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.04);
    osc2.stop(time + 0.05);
  }

  private playBass(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.output) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, time);
    filter.frequency.exponentialRampToValueAtTime(210, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playChordStab(notes: readonly number[], time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.output) return;

    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1750, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    filter.connect(gain);
    gain.connect(this.output);

    for (const midi of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  private playSparkleArp(freq: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.output) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playKick(time: number, vol: number): void {
    if (!this.ctx || !this.output) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.11);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    osc.connect(gain);
    gain.connect(this.output);

    osc.start(time);
    osc.stop(time + 0.14);
  }

  private playWoodSnare(time: number, vol: number): void {
    if (!this.ctx || !this.output || !this.noiseBuffer) return;

    // 1) 부드러운 우든스푼 타격음
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(240, time);
    body.frequency.exponentialRampToValueAtTime(125, time + 0.055);
    bodyGain.gain.setValueAtTime(vol * 0.65, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
    body.connect(bodyGain);
    bodyGain.connect(this.output);
    body.start(time);
    body.stop(time + 0.07);

    // 2) 짧은 브러시 스네어 노이즈
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, time);
    filter.Q.value = 1.2;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.75, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.output);
    src.start(time);
    src.stop(time + 0.085);
  }

  private playShaker(time: number, vol: number, dur: number): void {
    if (!this.ctx || !this.output || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);

    src.start(time);
    src.stop(time + dur + 0.01);
  }
}
