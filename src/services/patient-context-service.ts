import { Injectable, signal } from '@angular/core';
import { PatientResponse } from '../types/patient-type';

// Patient chosen for the next recording. Memory only: never in the URL or browser storage.
@Injectable({ providedIn: 'root' })
export class PatientContextService {
  private readonly selected = signal<PatientResponse | null>(null);
  readonly patient = this.selected.asReadonly();

  select(patient: PatientResponse): void {
    this.selected.set(patient);
  }

  clear(): void {
    this.selected.set(null);
  }
}