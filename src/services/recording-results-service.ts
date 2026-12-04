import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { environment } from '../environments/environment';
import { PhysicianNote } from '../types/clinical-type';
import { DiarizationChunk, DiarizedStatus } from '../types/diarization-type';

// Results of a finished recording, for the details page. Nothing is cached here:
// the data lives only as long as the component that asked for it.
// A value of null means "not available yet".
@Injectable({ providedIn: 'root' })
export class RecordingResultsService {
  private readonly http = inject(HttpClient);
  private readonly noteUrl = `${environment.apiUrl}/api/physiciannoteservice/physician-note`;
  private readonly recordingUrl = `${environment.apiUrl}/api/recordings`;

  noteResource(recordingId: () => string | undefined) {
    return rxResource({
      params: recordingId,
      stream: ({ params: id }) =>
        this.http
          .get<boolean>(`${this.noteUrl}/${id}/status`)
          .pipe(
            switchMap((ready) =>
              ready ? this.http.get<PhysicianNote>(`${this.noteUrl}/${id}`) : of(null),
            ),
          ),
    });
  }

  diarizationResource(recordingId: () => string | undefined) {
    return rxResource({
      params: recordingId,
      stream: ({ params: id }) =>
        this.http
          .get<DiarizedStatus>(`${this.recordingUrl}/${id}/diarized`)
          .pipe(
            switchMap(({ isDiarized }) =>
              isDiarized
                ? this.http.get<DiarizationChunk[]>(`${this.recordingUrl}/${id}/diarization`)
                : of(null),
            ),
          ),
    });
  }
}