import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-recording-reminder-dialog',
  templateUrl: './recording-reminder-dialog.html',
  styleUrl: './recording-reminder-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordingReminderDialog {
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  readonly open = input(false);
  readonly continued = output<void>();
  readonly stopped = output<void>();

  protected readonly limits = environment.recording;

  constructor() {
    // Open or close the native dialog whenever the "open" input changes.
    effect(() => {
      const dialog = this.dialog()?.nativeElement;
      if (!dialog) return;

      if (this.open()) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }

  // Esc must not dismiss the reminder without an answer.
  protected onCancel(event: Event): void {
    event.preventDefault();
  }
}