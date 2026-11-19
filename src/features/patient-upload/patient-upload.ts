import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { PatientService } from '../../services/patient-service';
import { CreatePatientsResponse, PatientBulkOutcome } from '../../types/patient-type';
import { PATIENT_FILE_ACCEPT, readPatientFile } from '../../utils/patient-file';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export interface RejectedRow {
  row: number;                       // file row number; never patient values
  outcome: PatientBulkOutcome;
}

// What the button tells the page when it finishes
export type PatientUploadOutcome =
  | { status: 'completed'; result: CreatePatientsResponse; rejectedRows: RejectedRow[] }
  | { status: 'failed'; errors: string[] };

@Component({
  selector: 'app-patient-upload',
  templateUrl: './patient-upload.html',
  styleUrl: './patient-upload.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientUpload {
  private readonly patientService = inject(PatientService);

  readonly started = output<void>();
  readonly completed = output<PatientUploadOutcome>();

  protected readonly accept = PATIENT_FILE_ACCEPT;
  protected readonly uploading = signal(false);

  protected async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';                       // lets the same file be chosen again
    if (!file) return;

    this.started.emit();

    if (file.size > MAX_FILE_BYTES) {
      this.completed.emit({ status: 'failed', errors: ['The file is larger than 5 MB.'] });
      return;
    }

    this.uploading.set(true);
    let rowNumbers: number[] = [];
    try {
      const parsed = await readPatientFile(file);
      if (parsed.errors.length) {
        this.completed.emit({ status: 'failed', errors: parsed.errors });
        return;
      }

      rowNumbers = parsed.rowNumbers;
      const result = await this.patientService.createRange(parsed.patients);

      const rejectedRows = result.items
        .filter(i => i.outcome === 'AlreadyExists' || i.outcome === 'DuplicateInList')
        .map(i => ({ row: rowNumbers[i.index], outcome: i.outcome }));

      this.completed.emit({ status: 'completed', result, rejectedRows });
    } catch (error) {
      this.completed.emit({ status: 'failed', errors: toMessages(error, rowNumbers) });
    } finally {
      this.uploading.set(false);
    }
  }
}

// Server messages hold no patient values
function toMessages(error: unknown, rowNumbers: number[]): string[] {
  if (!(error instanceof HttpErrorResponse)) return ['Upload failed. Try again.'];

  const problem = error.error;
  if (error.status === 400 && problem?.errors) {
    return Object.entries(problem.errors as Record<string, string[]>)
      .flatMap(([field, messages]) => messages.map(m => `${toRow(field, rowNumbers)}${m}`));
  }
  if (error.status === 400 || error.status === 409) {
    return [problem?.detail ?? problem?.title ?? 'The upload was rejected.'];
  }
  return ['Upload failed. Try again.'];
}

// "Patients[3].Mrn" -> "Row 5: "
function toRow(field: string, rowNumbers: number[]): string {
  const match = /^Patients\[(\d+)\]/i.exec(field);
  return match ? `Row ${rowNumbers[+match[1]] ?? +match[1] + 2}: ` : '';
}