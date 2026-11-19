import { ChangeDetectionStrategy, Component, model } from '@angular/core';

// Patient data: the search text stays in memory; never sent to the API, logged or stored.
@Component({
  selector: 'app-patient-search',
  templateUrl: './patient-search.html',
  styleUrl: './patient-search.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientSearch {
  readonly query = model('');

  protected onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected clear(): void {
    this.query.set('');
  }
}