import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';

export type RecorderPhase = 'idle' | 'starting' | 'recording' | 'paused' | 'processing' | 'done';

const BAR_COUNT = 40;
const FLAT = Array<number>(BAR_COUNT).fill(0);

@Component({
  selector: 'app-recorder-panel',
  templateUrl: './recorder-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recorder-panel.css',
})
export class RecorderPanel {
  readonly analyser = input<AnalyserNode | null>(null);
  readonly phase = input<RecorderPhase>('idle');
  readonly canStart = input(false);
  readonly canPause = input(false);
  readonly canStop = input(false);

  readonly start = output<void>();
  readonly pause = output<void>();
  readonly stop = output<void>();

  protected readonly levels = signal<number[]>(FLAT);
  protected readonly elapsed = signal(0);

  private readonly HALF = BAR_COUNT / 2;

  constructor() {
    effect(onCleanup => {
      if (this.phase() !== 'recording') {
        if (this.phase() === 'idle') this.elapsed.set(0);
        return;
      }
      const clock = setInterval(() => this.elapsed.update(s => s + 1), 1000);
      onCleanup(() => clearInterval(clock));
    });

    effect(onCleanup => {
      const phase = this.phase();
      const analyser = this.analyser();

      if (phase === 'recording' && analyser) {
        const buffer = new Uint8Array(analyser.frequencyBinCount);
        const binHz = analyser.context.sampleRate / analyser.fftSize;
        const low = Math.max(1, Math.round(85 / binHz));
        const high = Math.min(buffer.length - 1, Math.round(4000 / binHz));
        const edges = Array.from({ length: this.HALF + 1 }, (_, i) => Math.round(low * Math.pow(high / low, i / this.HALF)));
        const peaks = Array<number>(this.HALF).fill(0.05);
        let frame = 0;
        const draw = () => {
          analyser.getByteFrequencyData(buffer);
          const half = Array.from({ length: this.HALF }, (_, i) => {
            const from = edges[i];
            const to = Math.max(edges[i + 1], from + 1);
            let sum = 0;
            for (let b = from; b < to; b++) sum += buffer[b];
            const level = sum / (to - from) / 255;
            peaks[i] = Math.max(level, peaks[i] * 0.995, 0.05);
            return Math.min(1, level / peaks[i]);
          });
          this.levels.set([...[...half].reverse(), ...half]);
          frame = requestAnimationFrame(draw);
        };
        draw();
        onCleanup(() => cancelAnimationFrame(frame));
      } else if (phase === 'processing') {
        let peak = 0;
        const wave = setInterval(() => {
          peak = (peak + 1) % (BAR_COUNT + 10);
          this.levels.set(FLAT.map((_, i) => Math.max(0, 1 - Math.abs(i - peak) / 5)));
        }, 70);
        onCleanup(() => clearInterval(wave));
      } else if (phase === 'idle' || phase === 'done') {
        this.levels.set(FLAT);
      }
    });
  }

  protected formatTime(seconds: number): string {
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }
}