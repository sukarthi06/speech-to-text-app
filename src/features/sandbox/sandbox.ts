import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Footer } from '../../layout/footer/footer';
import { Header } from '../../layout/header/header';
import { RecordingService } from '../../services/recording-service';
import { DiarizationChunk } from '../../types/diarization-type';
import { SpeakerSegments } from '../speaker-segments/speaker-segments';

@Component({
  selector: 'app-sandbox',
  imports: [Header, Footer, SpeakerSegments],
  templateUrl: './sandbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './sandbox.css',
})
export class Sandbox {
  private readonly recordingService = inject(RecordingService);

  protected readonly status = signal<'idle' | 'loading' | 'error'>('idle');
  protected readonly chunks = signal<DiarizationChunk[] | null>(null);

  protected async loadDiarization(recordingId: string): Promise<void> {
    this.status.set('loading');
    this.chunks.set(null);
    try {
      this.chunks.set(await this.recordingService.getDiarization(recordingId.trim()));
      this.status.set('idle');
    } catch {
      this.status.set('error');
    }
  }
}