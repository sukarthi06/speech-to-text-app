import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PatientUploadOutcome } from '../patient-upload/patient-upload';

// Results of actions on the patient list. Counts, row numbers and messages only: no patient values.
export type PatientActionResult =
  | { action: 'upload'; outcome: PatientUploadOutcome }
  | { action: 'delete'; status: 'deleted' | 'notFound' | 'failed' };

@Component({
  selector: 'app-patient-action-summary',
  templateUrl: './patient-action-summary.html',
  styleUrl: './patient-action-summary.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientActionSummary {
  readonly result = input<PatientActionResult | null>(null);
  readonly dismissed = output<void>();
}