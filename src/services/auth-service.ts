import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthResponse, LoginRequest } from '../types/auth-type';
import { User } from '../types/user-type';
import { PatientContextService } from './patient-context-service';
import { RecordingContextService } from './recording-context-service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly baseUrl = environment.apiUrl;
  private refreshInFlight: Promise<boolean> | null = null;

  private readonly http = inject(HttpClient);
  private readonly patientContext = inject(PatientContextService);
  private readonly recordingContext = inject(RecordingContextService);

  private readonly token = signal<string | null>(null);
  readonly user = signal<User | null>(null);

  readonly accessToken = this.token.asReadonly();
  readonly isAuthenticated = computed(() => this.token() !== null);
  readonly loginInProgress = signal(false);

  async login(request: LoginRequest): Promise<void> {
  this.loginInProgress.set(true);

  try {
    if (this.refreshInFlight) {
      await this.refreshInFlight;
    }

    const response = await firstValueFrom(
      this.http.post<AuthResponse>(
        `${this.baseUrl}/api/auth/login`,
        request,
        { withCredentials: true },
      ),
    );

    this.token.set(response.accessToken);
  } finally {
    this.loginInProgress.set(false);
  }
}
  
  refresh(): Promise<boolean> {
    this.refreshInFlight ??= this.requestRefresh().finally(() => (this.refreshInFlight = null));
    return this.refreshInFlight;
  }

  private async requestRefresh(): Promise<boolean> {
    try {
      const response = await firstValueFrom(
        this.http.post<AuthResponse>(`${this.baseUrl}/api/auth/refresh`, null, { withCredentials: true })
      );
      this.token.set(response.accessToken);
      return true;
    } catch {
      this.token.set(null);
      return false;
    }
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post<void>(`${this.baseUrl}/api/auth/logout`, null, { withCredentials: true })
      );
    } catch {
      // Ignore: the local session is cleared below regardless.
    } finally {
      this.token.set(null);
      this.patientContext.clear();
      this.recordingContext.clear();
    }
  }
}