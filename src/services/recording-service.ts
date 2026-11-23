import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { DiarizationChunk, DiarizedStatus } from '../types/diarization-type';

export type DiarizationStatus = 'idle' | 'waiting' | 'ready' | 'timeout' | 'error';

@Injectable({
  providedIn: 'root',
})
export class RecordingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/recordings`;

  readonly status = signal<DiarizationStatus>('idle');
  readonly diarization = signal<DiarizationChunk[] | null>(null);

  reset(): void {
    this.status.set('idle');
    this.diarization.set(null);
  }

  async waitForDiarization(recordingId: string): Promise<void> {
    this.status.set('waiting');
    this.diarization.set(null);

    const maxWaitMs = 2 * 60 * 1000;
    const maxDelayMs = 10000;
    const startTime = Date.now();
    let delayMs = 2000;

    try {
      while (Date.now() - startTime < maxWaitMs) {
        const { isDiarized } = await this.isDiarized(recordingId);

        if (isDiarized) {
          this.diarization.set(await this.getDiarization(recordingId));
          this.status.set('ready');
          return;
        }

        await this.delay(delayMs);
        delayMs = Math.min(delayMs * 1.5, maxDelayMs);
      }

      this.status.set('timeout');
    } catch {
      this.status.set('error');
    }
  }

  isDiarized(recordingId: string): Promise<DiarizedStatus> {
    return firstValueFrom(this.http.get<DiarizedStatus>(`${this.baseUrl}/${recordingId}/diarized`));
  }

  getDiarization(recordingId: string): Promise<DiarizationChunk[]> {
    return firstValueFrom(this.http.get<DiarizationChunk[]>(`${this.baseUrl}/${recordingId}/diarization`));
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}