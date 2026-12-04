import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../environments/environment';
import { AudioAccess } from '../types/audio-access-type';

@Injectable({ providedIn: 'root' })
export class RecordingAudioService {
  private readonly baseUrl = `${environment.apiUrl}/api/recordings`;
  private readonly http = inject(HttpClient);

  audioUrl(recordingId: string): string {
    return `${this.baseUrl}/${recordingId}/audio`;
  }

  // Removes the audio cookie. Works after sign-out too.
  endAccess(recordingId: string): void {
    this.http
      .delete(`${this.baseUrl}/${recordingId}/audio-access`, { withCredentials: true })
      .subscribe({ error: () => { } }); // If this fails, the cookie still expires on its own.
  }

  // The response also sets the short-lived cookie that the player needs.
  // Call this while a component is being created: the request is tied to its lifetime.
  accessResource(recordingId: () => string | undefined) {
    return httpResource<AudioAccess>(() => {
      const id = recordingId();
      return id
        ? { url: `${this.baseUrl}/${id}/audio-access`, withCredentials: true }
        : undefined;
    });
  }

  // Same endpoint as accessResource: every call issues a new cookie.
  requestAccess(recordingId: string) {
    return this.http.get<AudioAccess>(`${this.baseUrl}/${recordingId}/audio-access`, {
      withCredentials: true,
    });
  }
}