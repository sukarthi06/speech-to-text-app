import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Footer } from '../../layout/footer/footer';
import { Header } from '../../layout/header/header';
import { PatientService } from '../../services/patient-service';
import { PatientResponse } from '../../types/patient-type';
import { PatientUpload, PatientUploadOutcome } from '../patient-upload/patient-upload';
import { PatientActionResult, PatientActionSummary } from '../patient-action-summary/patient-action-summary';
import { PatientSearch } from '../patient-search/patient-search';
import { PatientDialog } from '../patient-dialog/patient-dialog';
import { PatientDeleteDialog, PatientDeleteStatus } from '../patient-delete-dialog/patient-delete-dialog';
import { PatientContextService } from '../../services/patient-context-service';
import { Router } from '@angular/router';

// Patient data: kept in memory (signals) only. No console logging, no browser storage.
// Search runs locally on the loaded list; the search text is never sent to the API.
@Component({
  selector: 'app-patients',
  imports: [Header, Footer, DatePipe, PatientUpload, PatientActionSummary, 
    PatientSearch, PatientDialog, PatientDeleteDialog],
  templateUrl: './patients.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './patients.css',
})
export class Patients {
  private readonly patientService = inject(PatientService);
  private readonly router = inject(Router);
  private readonly patientContext = inject(PatientContextService);

  private readonly batchSize = 100;      // patients per API call
  private readonly maxPatients = 5000;   // safety cap so a huge list can't freeze the browser

  protected readonly pageSize = 12;
  protected readonly pageNumber = signal(1);
  protected readonly patients = signal<PatientResponse[]>([]);   // everything loaded
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly limitReached = signal(false);
  protected readonly sortColumn = signal<SortColumn | null>('name');
  protected readonly sortDirection = signal<'asc' | 'desc'>('asc');

  protected readonly columns: { key: SortColumn; label: string; width: string }[] = [
    { key: 'name', label: 'Name', width: '21%' },
    { key: 'recordingCount', label: 'Recordings', width: '8%' },
    { key: 'mrn', label: 'MRN', width: '12%' },
    { key: 'doB', label: 'Date of birth', width: '13%' },
    { key: 'sex', label: 'Sex', width: '9%' },
    { key: 'phone', label: 'Phone', width: '14%' },
    { key: 'email', label: 'Email', width: '14%' }
  ];

  protected readonly serialColumnWidth = '3%';

  protected readonly searchText = signal('');

  // Partial, case-insensitive match on name, MRN and email; phone compares digits only
  protected readonly filteredPatients = computed(() => {
    const term = this.searchText().trim().toLowerCase();
    if (!term) return this.patients();

    const digits = term.replace(/\D/g, '');
    return this.patients().filter(p =>
      p.name.toLowerCase().includes(term) ||
      p.mrn.toLowerCase().includes(term) ||
      (p.email?.toLowerCase().includes(term) ?? false) ||
      matchesPhone(p.phone, digits));
  });

  protected readonly pageCount = computed(() =>
        Math.max(1, Math.ceil(this.sortedPatients().length / this.pageSize)));

  protected readonly pagedPatients = computed(() => {
    const start = (this.pageNumber() - 1) * this.pageSize;
        return this.sortedPatients().slice(start, start + this.pageSize);
  });

  protected readonly actionResult = signal<PatientActionResult | null>(null);

  constructor() {
    void this.loadAll();
  }

  protected onSearch(text: string): void {
    this.searchText.set(text);
    this.pageNumber.set(1);              // new search starts on the first page
  }

  protected onSort(column: SortColumn): void {
    if (this.sortColumn() === column) {
      this.sortDirection.update(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
    this.pageNumber.set(1);
  }

  protected startRecording(patient: PatientResponse): void {
    this.patientContext.select(patient);
    void this.router.navigate(['/recorder']);
  }

  protected goToPage(input: HTMLInputElement): void {
    const page = Math.trunc(Number(input.value));
    if (page >= 1) this.pageNumber.set(Math.min(page, this.pageCount()));
    input.value = String(this.pageNumber());   // show the page actually in use
  }

  protected async loadAll(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    this.limitReached.set(false);

    const loaded: PatientResponse[] = [];
    try {
      for (let batch = 1; ; batch++) {
        const rows = await this.patientService.getAll(batch, this.batchSize);
        loaded.push(...rows);

        if (rows.length < this.batchSize) break;          // last batch
        if (loaded.length >= this.maxPatients) {
          this.limitReached.set(true);
          break;
        }
      }
      this.patients.set(loaded);
      this.pageNumber.set(1);
    } catch {
      this.loadError.set("Couldn't load patients. Try again.");
    } finally {
      this.loading.set(false);
    }
  }

  protected onUploadCompleted(outcome: PatientUploadOutcome): void {
    this.actionResult.set({ action: 'upload', outcome });
    if (outcome.status === 'completed') {
      void this.loadAll();
    }
  }

  protected onPatientSaved(): void {
    this.actionResult.set(null);
    void this.loadAll();
  }

  protected onPatientDeleted(status: PatientDeleteStatus): void {
    this.actionResult.set({ action: 'delete', status });
    if (status !== 'failed') {
      void this.loadAll();
    }
  }

  protected readonly sortedPatients = computed(() => {
    const column = this.sortColumn();
    const list = this.filteredPatients();
    if (!column) return list;
    const direction = this.sortDirection() === 'asc' ? 1 : -1;
    return [...list].sort((a, b) =>
      compareValues(sortValue(a, column), sortValue(b, column), direction));
  });
  
}

function matchesPhone(phone: string | null | undefined, digits: string): boolean {
  if (!digits || !phone) return false;
  const phoneDigits = phone.replace(/\D/g, '');
  return digits.length >= 3 ? phoneDigits.includes(digits) : phoneDigits.startsWith(digits);
}

type SortColumn = 'name' | 'mrn' | 'doB' | 'sex' | 'phone' | 'email' | 'recordingCount';

function sortValue(p: PatientResponse, column: SortColumn): string | null {
  if (column === 'recordingCount') return p.recordingCount > 0 ? String(p.recordingCount) : null;
  return column === 'phone' ? p.phone?.replace(/\D/g, '') || null : p[column];
}

function compareValues(a: string | null, b: string | null, direction: number): number {
  if (!a && !b) return 0;
  if (!a) return 1;   // blanks always last
  if (!b) return -1;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }) * direction;
}