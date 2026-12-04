import { Injectable, signal } from '@angular/core';
import { MyRecordingItem } from '../types/recording-list-type';

// Recording opened on the details page. Memory only: never in the URL or browser storage.
@Injectable({ providedIn: 'root' })
export class RecordingContextService {
  private readonly selected = signal<MyRecordingItem | null>(null);
  readonly recording = this.selected.asReadonly();

  select(recording: MyRecordingItem): void {
    this.selected.set(recording);
  }

  clear(): void {
    this.selected.set(null);
  }
}