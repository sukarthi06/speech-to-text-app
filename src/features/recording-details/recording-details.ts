import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PageLayout } from '../../layout/page-layout/page-layout';
import { RecordingContextService } from '../../services/recording-context-service';
import { RecordingResultsService } from '../../services/recording-results-service';
import { RecorderResults } from '../recorder-results/recorder-results';
import { RecordingPlayer } from '../recording-player/recording-player';
import { formatRecordingDuration } from '../../utils/recording-duration';

@Component({
  selector: 'app-recording-details',
  imports: [PageLayout, DatePipe, RouterLink, RecorderResults, RecordingPlayer],
  templateUrl: './recording-details.html',
  styleUrl: './recording-details.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RecordingDetails {
  protected readonly selected = inject(RecordingContextService).recording;
  private readonly recordingId = computed(() => this.selected()?.recording.recordingId);

  private readonly resultsService = inject(RecordingResultsService);
  protected readonly noteResource = this.resultsService.noteResource(this.recordingId);
  protected readonly diarizationResource =
    this.resultsService.diarizationResource(this.recordingId);

  // value() throws after a failed request, so check hasValue() first.
  protected readonly note = computed(() =>
    this.noteResource.hasValue() ? this.noteResource.value() : null,
  );
  protected readonly diarization = computed(() =>
    this.diarizationResource.hasValue() ? this.diarizationResource.value() : null,
  );

  protected reloadResults(): void {
    this.noteResource.reload();
    this.diarizationResource.reload();
  }

  protected readonly formatDuration = formatRecordingDuration;
}