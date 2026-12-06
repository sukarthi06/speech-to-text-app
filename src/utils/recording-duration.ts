import { MyRecordingItem } from '../types/recording-list-type';

// Elapsed time between start and stop, in milliseconds.
// Returns null when the recording has no stop time or either time is unusable.
// It is wall-clock time, so any time spent paused is included.
export function recordingDurationMs(item: MyRecordingItem): number | null {
    const start = Date.parse(item.recording.startedAt);
    const stop = item.recording.stoppedAt ? Date.parse(item.recording.stoppedAt) : NaN;

    if (Number.isNaN(start) || Number.isNaN(stop) || stop < start) return null;

    return stop - start;
}

// mm:ss with whole seconds. Minutes keep counting past 59, so 75 minutes shows 75:00.
// Shows a dash when the duration is unknown.
export function formatRecordingDuration(item: MyRecordingItem): string {
    const ms = recordingDurationMs(item);
    if (ms === null) return '—';

    const totalSeconds = Math.floor(ms / 1000);
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');

    return `${minutes}:${seconds}`;
}
