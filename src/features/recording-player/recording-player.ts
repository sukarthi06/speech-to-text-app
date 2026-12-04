import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { RecordingAudioService } from '../../services/recording-audio-service';

type PlayerPhase = 'ready' | 'reconnecting' | 'failed';

const BAR_COUNT = 40;
const HALF = BAR_COUNT / 2;
const SKIP_SECONDS = 10;
const SPEEDS = [1, 1.25, 1.5, 2, 0.75];

@Component({
  selector: 'app-recording-player',
  templateUrl: './recording-player.html',
  styleUrl: './recording-player.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordingPlayer {
  readonly recordingId = input.required<string>();

  private readonly audioService = inject(RecordingAudioService);
  private readonly player = viewChild<ElementRef<HTMLAudioElement>>('player');

  protected readonly audioAccess = this.audioService.accessResource(this.recordingId);
  protected readonly audioUrl = computed(() => this.audioService.audioUrl(this.recordingId()));

  // What the controls show. The <audio> element stays the source of truth.
  protected readonly playing = signal(false);
  protected readonly duration = signal(0);
  private readonly currentTime = signal(0);
  private readonly dragTime = signal<number | null>(null);
  protected readonly shownTime = computed(() => this.dragTime() ?? this.currentTime());
  protected readonly volume = signal(1);
  protected readonly muted = signal(false);
  protected readonly speed = signal(1);

  protected readonly levels = signal<number[]>(Array<number>(BAR_COUNT).fill(0));
  private readonly analyser = signal<AnalyserNode | null>(null);
  private audioContext: AudioContext | null = null;

  protected readonly playerPhase = signal<PlayerPhase>('ready');
  private resumeAt = 0;
  private resumePlaying = false;

  constructor() {
    // Renews the cookie before it expires, only while audio is playing.
    effect((onCleanup) => {
      const lifetime = this.audioAccess.hasValue()
        ? this.audioAccess.value().expiresInSeconds
        : null;
      if (!lifetime) return;

      const seconds = Math.max(
        lifetime - environment.playback.renewAudioBeforeSeconds,
        lifetime / 2,
      );
      const timer = setInterval(() => {
        if (this.playing()) this.keepAccess();
      }, seconds * 1000);
      onCleanup(() => clearInterval(timer));
    });

    // Moves the bars while audio plays, the same way as the recorder panel.
    effect((onCleanup) => {
      const analyser = this.analyser();
      if (!analyser || !this.playing()) return;

      const buffer = new Uint8Array(analyser.frequencyBinCount);
      const binHz = analyser.context.sampleRate / analyser.fftSize;
      const low = Math.max(1, Math.round(85 / binHz));
      const high = Math.min(buffer.length - 1, Math.round(4000 / binHz));
      const edges = Array.from({ length: HALF + 1 }, (_, i) =>
        Math.round(low * Math.pow(high / low, i / HALF)),
      );
      const peaks = Array<number>(HALF).fill(0.05);
      let frame = 0;
      const draw = () => {
        analyser.getByteFrequencyData(buffer);
        const half = Array.from({ length: HALF }, (_, i) => {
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
    });

    // Runs when the user leaves the page, including on log out.
    inject(DestroyRef).onDestroy(() => {
      this.audioService.endAccess(this.recordingId());
      void this.audioContext?.close();
    });
  }

  protected togglePlay(audio: HTMLAudioElement): void {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    this.connectBars(audio);
    audio.play().catch(() => {}); // A load failure arrives through the error event.
  }

  protected skip(audio: HTMLAudioElement, direction: 1 | -1): void {
    const target = audio.currentTime + direction * SKIP_SECONDS;
    this.moveTo(audio, Math.min(Math.max(target, 0), this.duration()));
  }

  // While the slider is dragged only the time label moves, so we don't request audio
  // for every pixel. The jump happens when the slider is released.
  protected drag(seconds: string): void {
    this.dragTime.set(Number(seconds));
  }

  protected release(audio: HTMLAudioElement, seconds: string): void {
    this.moveTo(audio, Number(seconds));
    this.dragTime.set(null);
  }

  protected changeSpeed(audio: HTMLAudioElement): void {
    const next = SPEEDS[(SPEEDS.indexOf(this.speed()) + 1) % SPEEDS.length];
    // defaultPlaybackRate keeps the speed when the audio is reloaded after a reconnect.
    audio.defaultPlaybackRate = next;
    audio.playbackRate = next;
    this.speed.set(next);
  }

  protected changeVolume(audio: HTMLAudioElement, value: string): void {
    audio.volume = Number(value);
    audio.muted = false;
  }

  protected toggleMute(audio: HTMLAudioElement): void {
    audio.muted = !audio.muted;
  }

  protected onVolumeChange(audio: HTMLAudioElement): void {
    this.volume.set(audio.volume);
    this.muted.set(audio.muted);
  }

  protected onTimeUpdate(audio: HTMLAudioElement): void {
    // A reload briefly reports 0; keep showing the old position until it's ready.
    if (this.playerPhase() === 'ready') this.currentTime.set(audio.currentTime);
  }

  protected onDurationChange(audio: HTMLAudioElement): void {
    if (Number.isFinite(audio.duration)) this.duration.set(audio.duration);
  }

  protected onPlay(): void {
    this.playing.set(true);
    this.keepAccess();
  }

  // Usually means the cookie expired, for example after a long pause or sleep.
  // The browser pauses before reporting the error, but playing() still holds
  // what the user wanted, because the pause event arrives afterwards.
  protected onAudioError(audio: HTMLAudioElement): void {
    if (this.playerPhase() !== 'ready') {
      this.playerPhase.set('failed'); // A new cookie didn't help, so stop trying.
      return;
    }
    this.resumeAt = audio.currentTime;
    this.resumePlaying = this.playing();
    this.reconnect(audio);
  }

  protected async reconnect(audio: HTMLAudioElement): Promise<void> {
    this.playerPhase.set('reconnecting');
    try {
      const access = await this.requestAccess();
      if (access.status === 'Available') {
        audio.load();
        audio.currentTime = this.resumeAt;
        if (this.resumePlaying) audio.play().catch(() => {});
        return;
      }
    } catch {
      // Shown to the user below.
    }
    this.playerPhase.set('failed');
  }

  protected formatTime(seconds: number): string {
    const total = Math.floor(seconds);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  private moveTo(audio: HTMLAudioElement, seconds: number): void {
    audio.currentTime = seconds;
    this.currentTime.set(seconds);
  }

  // Sends the audio through an analyser so the bars can read it. Done on the first
  // click, because browsers only start audio processing after a user action.
  private connectBars(audio: HTMLAudioElement): void {
    if (!this.audioContext) {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.55;
      context.createMediaElementSource(audio).connect(analyser);
      analyser.connect(context.destination);
      this.audioContext = context;
      this.analyser.set(analyser);
    }
    void this.audioContext.resume();
  }

  // A failure is ignored here: if the cookie has really expired, the player errors and reconnects.
  private keepAccess(): void {
    this.requestAccess().catch(() => {});
  }

  private requestAccess() {
    return firstValueFrom(this.audioService.requestAccess(this.recordingId()));
  }
}