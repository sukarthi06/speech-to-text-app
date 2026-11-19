import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { PatientService } from '../../services/patient-service';
import { PatientRequest, PatientResponse } from '../../types/patient-type';
import { PatientForm } from '../patient-form/patient-form';

type DialogMode =
  | { kind: 'add' }
  | { kind: 'edit'; patientId: string; initial: PatientRequest };

// Patient data: the form is destroyed on close, so nothing typed stays in memory or the DOM.
@Component({
  selector: 'app-patient-dialog',
  imports: [PatientForm],
  templateUrl: './patient-dialog.html',
  styleUrl: './patient-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientDialog {
  private readonly patientService = inject(PatientService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly saved = output<void>();

  protected readonly mode = signal<DialogMode>({ kind: 'add' });
  protected readonly isOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly title = computed(() => this.mode().kind === 'add' ? 'Add patient' : 'Edit patient');
  protected readonly submitLabel = computed(() => this.mode().kind === 'add' ? 'Save patient' : 'Save changes');
  protected readonly initial = computed(() => {
    const m = this.mode();
    return m.kind === 'edit' ? m.initial : null;
  });

  openForAdd(): void {
    this.openWith({ kind: 'add' });
  }

  openForEdit(patient: PatientResponse): void {
    this.openWith({ kind: 'edit', patientId: patient.patientId, initial: patient });
  }

  protected close(): void {
    if (this.saving()) return;
    this.dialog().nativeElement.close();
  }

  // Esc key: ignore while a save is in flight
  protected onCancel(event: Event): void {
    if (this.saving()) event.preventDefault();
  }

  // Runs for every close (button, Esc, after save): removes the form
  protected onClosed(): void {
    this.isOpen.set(false);
    this.serverError.set(null);
  }

  protected async onSubmitted(patient: PatientRequest): Promise<void> {
    const m = this.mode();
    this.saving.set(true);
    this.serverError.set(null);
    try {
      if (m.kind === 'add') {
        await this.patientService.create(patient);
      } else {
        await this.patientService.update(m.patientId, patient);
      }
      this.saving.set(false);
      this.dialog().nativeElement.close();
      this.saved.emit();
    } catch (error) {
      this.serverError.set(toMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  private openWith(mode: DialogMode): void {
    this.mode.set(mode);
    this.serverError.set(null);
    this.isOpen.set(true);
    this.dialog().nativeElement.showModal();
  }
}

// Server messages hold no patient values
function toMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const problem = error.error;
    if (error.status === 409) {
      return problem?.detail ?? 'An active patient with this MRN already exists.';
    }
    if (error.status === 404) {
      return 'This patient no longer exists. It may have been deleted.';
    }
    if (error.status === 400 && problem?.errors) {
      return Object.values(problem.errors as Record<string, string[]>).flat().join(' ');
    }
  }
  return "Couldn't save the patient. Try again.";
}