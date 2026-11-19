import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { PatientService } from '../../services/patient-service';
import { PatientResponse } from '../../types/patient-type';

export type PatientDeleteStatus = 'deleted' | 'notFound' | 'failed';

// Patient data: the patient is held only while the popup is open, then cleared.
@Component({
  selector: 'app-patient-delete-dialog',
  templateUrl: './patient-delete-dialog.html',
  styleUrl: './patient-delete-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientDeleteDialog {
  private readonly patientService = inject(PatientService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly completed = output<PatientDeleteStatus>();

  protected readonly patient = signal<PatientResponse | null>(null);
  protected readonly deleting = signal(false);

  open(patient: PatientResponse): void {
    this.patient.set(patient);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    if (this.deleting()) return;
    this.dialog().nativeElement.close();
  }

  // Esc key: ignore while the delete is in flight
  protected onCancel(event: Event): void {
    if (this.deleting()) event.preventDefault();
  }

  protected onClosed(): void {
    this.patient.set(null);
  }

  protected async confirmDelete(): Promise<void> {
    const patient = this.patient();
    if (!patient) return;

    this.deleting.set(true);
    let status: PatientDeleteStatus;
    try {
      await this.patientService.delete(patient.patientId);
      status = 'deleted';
    } catch (error) {
      status = error instanceof HttpErrorResponse && error.status === 404 ? 'notFound' : 'failed';
    } finally {
      this.deleting.set(false);
    }

    this.dialog().nativeElement.close();
    this.completed.emit(status);
  }
}