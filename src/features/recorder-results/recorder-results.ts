import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Icd10Code, SoapNote } from '../../types/clinical-type';
import { DiarizationChunk } from '../../types/diarization-type';
import { TranscriptSegment } from '../../types/transcript-segment';
import { AudioTranscript } from '../audio-transcript/audio-transcript';
import { Icd10Codes } from '../icd10-codes/icd10-codes';
import { PhysicianNotes } from '../physician-notes/physician-notes';
import { SpeakerSegments } from '../speaker-segments/speaker-segments';
import { DiarizationStatus } from '../../services/recording-service';

type ResultTab = 'icd' | 'soap' | 'segments';

@Component({
  selector: 'app-recorder-results',
  imports: [Icd10Codes, PhysicianNotes, SpeakerSegments, AudioTranscript],
  templateUrl: './recorder-results.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './recorder-results.css',
})
export class RecorderResults {
  readonly icd10Codes = input<Icd10Code[] | null>(null);
  readonly soapNote = input<SoapNote | null>(null);
  readonly diarization = input<DiarizationChunk[] | null>(null);
  readonly liveSegments = input<TranscriptSegment[]>([]);
  readonly diarizationStatus = input<DiarizationStatus>('idle');

  protected readonly activeTab = signal<ResultTab>('soap');

  protected readonly icdCount = computed(() => this.icd10Codes()?.length ?? 0);
  protected readonly hasSoapNote = computed(() => this.soapNote() !== null);
  protected readonly hasSegments = computed(() => this.diarization() !== null);
}