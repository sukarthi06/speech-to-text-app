import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import {
  CreatePatientsResponse,
  PatientRequest,
  PatientResponse,
  SearchPatientsRequest,
} from '../types/patient-type';

// Patient data: no console logging, no browser storage, no patient values in URLs.
// Only patientId and paging numbers ever go into a URL; search uses a POST body.
@Injectable({
  providedIn: 'root',
})
export class PatientService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/patients`;

  create(patient: PatientRequest): Promise<PatientResponse> {
    return firstValueFrom(this.http.post<PatientResponse>(this.baseUrl, patient));
  }

  createRange(patients: PatientRequest[]): Promise<CreatePatientsResponse> {
    return firstValueFrom(
      this.http.post<CreatePatientsResponse>(`${this.baseUrl}/bulk`, { patients }));
  }

  getAll(pageNumber = 1, pageSize = 50): Promise<PatientResponse[]> {
    const params = new HttpParams()
      .set('pageNumber', pageNumber)
      .set('pageSize', pageSize);

    return firstValueFrom(this.http.get<PatientResponse[]>(this.baseUrl, { params }));
  }

  getById(patientId: string): Promise<PatientResponse> {
    return firstValueFrom(
      this.http.get<PatientResponse>(`${this.baseUrl}/${encodeURIComponent(patientId)}`));
  }

  search(criteria: SearchPatientsRequest): Promise<PatientResponse[]> {
    return firstValueFrom(
      this.http.post<PatientResponse[]>(`${this.baseUrl}/search`, criteria));
  }

  update(patientId: string, patient: PatientRequest): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(`${this.baseUrl}/${encodeURIComponent(patientId)}`, patient));
  }

  delete(patientId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(patientId)}`));
  }

  linkRecording(patientId: string, recordingId: string): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(
        `${this.baseUrl}/${encodeURIComponent(patientId)}/recordings`,
        { recordingId }));
  }
  
}