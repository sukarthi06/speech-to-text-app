import { Injectable, OnDestroy, signal } from '@angular/core';
import { environment } from '../environments/environment';

const MS_PER_MINUTE = 60_000;
const CHECK_INTERVAL_MS = 1000;

/**
 * Tracks active recording time and enforces the reminder and maximum limits
 * from environment.recording. Provided per recorder component, so each
 * recording page gets its own instance.
 */
@Injectable()
export class RecordingLimitService implements OnDestroy {
  private readonly limits = environment.recording;

  readonly reminderVisible = signal(false);
  readonly limitMessage = signal<string | null>(null);

  private onLimitReached?: () => void;
  private timer?: ReturnType<typeof setInterval>;

  // Time is counted from timestamps, and only while recording.
  private activeMs = 0;
  private segmentStartedAt: number | null = null;
  private nextReminderAtMs = 0;
  private reminderShownAtMs = 0;

  /** Fresh recording: reset everything and start the clock. */
  start(onLimitReached: () => void): void {
    this.onLimitReached = onLimitReached;
    this.activeMs = 0;
    this.nextReminderAtMs = this.limits.reminderAfterMinutes * MS_PER_MINUTE;
    this.reminderShownAtMs = 0;
    this.reminderVisible.set(false);
    this.limitMessage.set(null);
    this.segmentStartedAt = performance.now();
    this.stopTimer();
    this.timer = setInterval(() => this.check(), CHECK_INTERVAL_MS);
  }

  pause(): void {
    this.endSegment();
  }

  resume(): void {
    // Only resume a clock that was started and is currently paused.
    if (this.timer !== undefined && this.segmentStartedAt === null) {
      this.segmentStartedAt = performance.now();
    }
  }

  /** The recording ended, either by the user or by a limit. */
  stop(): void {
    this.endSegment();
    this.stopTimer();
    this.reminderVisible.set(false);
  }

  /** "Continue" on the reminder: snooze from now. */
  continueRecording(): void {
    this.reminderVisible.set(false);
    this.nextReminderAtMs = this.activeElapsedMs() + this.limits.snoozeMinutes * MS_PER_MINUTE;
  }

  /** Show a message when the stop came from outside, for example the server. */
  showMessage(message: string): void {
    this.limitMessage.set(message);
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private check(): void {
    if (this.segmentStartedAt === null) return;   // paused or not recording

    const elapsed = this.activeElapsedMs();

    if (elapsed >= this.limits.maxMinutes * MS_PER_MINUTE) {
      this.reachLimit(`Maximum recording time of ${this.limits.maxMinutes} minutes reached. The recording has been stopped.`);
      return;
    }

    if (this.reminderVisible()) {
      if (elapsed - this.reminderShownAtMs >= this.limits.reminderResponseMinutes * MS_PER_MINUTE) {
        this.reachLimit('The recording was stopped because the reminder was not answered.');
      }
      return;
    }

    if (elapsed >= this.nextReminderAtMs) {
      this.reminderShownAtMs = elapsed;
      this.reminderVisible.set(true);
    }
  }

  private reachLimit(message: string): void {
    this.limitMessage.set(message);
    this.onLimitReached?.();
  }

  private endSegment(): void {
    if (this.segmentStartedAt === null) return;
    this.activeMs += performance.now() - this.segmentStartedAt;
    this.segmentStartedAt = null;
  }

  private activeElapsedMs(): number {
    return this.activeMs +
      (this.segmentStartedAt === null ? 0 : performance.now() - this.segmentStartedAt);
  }

  private stopTimer(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}