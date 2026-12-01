import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { MyRecordingsResponse } from '../types/recording-list-type';

@Injectable({
  providedIn: 'root',
})
export class MyRecordingsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/api/my-recordings`;

  getMyRecordings(): Promise<MyRecordingsResponse> {
    return firstValueFrom(
      this.http.get<MyRecordingsResponse>(this.endpoint),
    );
  }
}