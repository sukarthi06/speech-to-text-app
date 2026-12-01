import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PhysicianNote, PhysicianNoteStatus } from '../types/clinical-type';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class PhysicianNoteService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/physiciannoteservice/physician-note`;

  readonly note = signal<PhysicianNote | null>(null);
  readonly isPolling = signal(false);
  readonly error = signal<string | null>(null);

  async waitForNote(recordingId: string): Promise<void> {
    this.isPolling.set(true);
    this.error.set(null);
    this.note.set(null);

    const maxWaitMs = 2 * 60 * 1000; // 2 minutes total, adjust as needed
    const startTime = Date.now();
    let delayMs = 2000; // start at 2s
    const maxDelayMs = 10000; // cap at 10s between checks

    try {
      while (Date.now() - startTime < maxWaitMs) {
        const status = await this.checkAvailability(recordingId);

        if (status.isAvailable) {
          const note = await this.getNote(recordingId);
          this.note.set(note);
          return;
        }

        await this.delay(delayMs);
        delayMs = Math.min(delayMs * 1.5, maxDelayMs); // back off, capped
      }

      this.error.set('Physician note was not ready in time.');
    } catch (err) {
      this.error.set('Failed to fetch physician note.');
      throw err;
    } finally {
      this.isPolling.set(false);
    }
  }

  private async checkAvailability(recordingId: string): Promise<PhysicianNoteStatus> {
    const isAvailable = await firstValueFrom(
      this.http.get<boolean>(`${this.baseUrl}/${recordingId}/status`),
    );
    return { isAvailable };
  }

  private getNote(recordingId: string): Promise<PhysicianNote> {
    return firstValueFrom(this.http.get<PhysicianNote>(`${this.baseUrl}/${recordingId}`));
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}