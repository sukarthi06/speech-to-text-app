import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, formatDate } from '@angular/common';
import { PageLayout } from '../../layout/page-layout/page-layout';
import { MyRecordingsService } from '../../services/my-recordings-service';
import { MyRecordingItem, MyRecordingsResponse } from '../../types/recording-list-type';
import { Router, RouterLink } from '@angular/router';
import { RecordingContextService } from '../../services/recording-context-service';
import { formatRecordingDuration, recordingDurationMs } from '../../utils/recording-duration';

type SortColumn = 'startedAt' | 'stoppedAt' | 'patient' | 'mrn' | 'duration';
type SortDirection = 'asc' | 'desc';
type SortValue = string | number | null;

@Component({
  selector: 'app-recordings',
  imports: [PageLayout, DatePipe, RouterLink],
  templateUrl: './recordings.html',
  styleUrl: './recordings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Recordings {
  private readonly recordingsService = inject(MyRecordingsService);
  private readonly recordingContext = inject(RecordingContextService);
  private readonly router = inject(Router);

  protected readonly response = signal<MyRecordingsResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  protected readonly pageSize = 12;
  protected readonly pageNumber = signal(1);
  protected readonly searchText = signal('');
  protected readonly sortColumn = signal<SortColumn>('startedAt');
  protected readonly sortDirection = signal<SortDirection>('desc');

  protected readonly columns: {
    key: SortColumn;
    label: string;
    width: string;
  }[] = [
      { key: 'patient', label: 'Patient', width: '20%' },
      { key: 'mrn', label: 'MRN', width: '14%' },
      { key: 'startedAt', label: 'Started', width: '22%' },
      { key: 'stoppedAt', label: 'Stopped', width: '22%' },
      { key: 'duration', label: 'Duration', width: '10%' }    
    ];

  protected readonly serialColumnWidth = '3%';
  protected readonly actionColumnWidth = '8%';

  protected readonly filteredRecordings = computed(() => {
    const items = this.response()?.items ?? [];
    const term = this.searchText().trim().toLowerCase();

    if (!term) return items;

    return items.filter(item => {
      const patient = item.patient;
      const searchableValues = [
        patient?.name,
        patient?.mrn,
        patient?.phone,
        patient?.email,
        searchableDate(item.recording.startedAt),
        searchableDate(item.recording.stoppedAt),
      ];

      return searchableValues.some(value => value?.toLowerCase().includes(term));
    });
  });

  protected readonly sortedRecordings = computed(() => {
    const direction = this.sortDirection() === 'asc' ? 1 : -1;

    return [...this.filteredRecordings()].sort((a, b) =>
      compareValues(
        getSortValue(a, this.sortColumn()),
        getSortValue(b, this.sortColumn()),
        direction,
      ),
    );
  });

  protected readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.sortedRecordings().length / this.pageSize)),
  );

  protected readonly pagedRecordings = computed(() => {
    const start = (this.pageNumber() - 1) * this.pageSize;
    return this.sortedRecordings().slice(start, start + this.pageSize);
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);

    try {
      this.response.set(await this.recordingsService.getMyRecordings());
      this.pageNumber.set(1);
    } catch {
      this.loadError.set("Couldn't load your recordings. Try again.");
    } finally {
      this.loading.set(false);
    }
  }

  protected view(item: MyRecordingItem): void {
    this.recordingContext.select(item);
    void this.router.navigate(['/recording-details']);
  }

  protected onSearch(text: string): void {
    this.searchText.set(text);
    this.pageNumber.set(1);
  }

  protected onSort(column: SortColumn): void {
    if (this.sortColumn() === column) {
      this.sortDirection.update(direction => direction === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set(column === 'startedAt' ? 'desc' : 'asc');
    }

    this.pageNumber.set(1);
  }

  protected goToPage(input: HTMLInputElement): void {
    const page = Math.trunc(Number(input.value));

    if (page >= 1) {
      this.pageNumber.set(Math.min(page, this.pageCount()));
    }

    input.value = String(this.pageNumber());
  }

  protected setPage(page: number): void {
    this.pageNumber.set(Math.max(1, Math.min(page, this.pageCount())));
  }

  protected readonly formatDuration = formatRecordingDuration;
}

function searchableDate(value: string | null): string {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return `${date.toLocaleString()} ${formatDate(date, 'MMM dd, yyyy, hh:mm:ss a', 'en-US')}`.toLowerCase();
}

function getSortValue(item: MyRecordingItem, column: SortColumn): SortValue {
  switch (column) {
    case 'startedAt':
      return toTimestamp(item.recording.startedAt);
    case 'stoppedAt':
      return toTimestamp(item.recording.stoppedAt);
    case 'patient':
      return item.patient?.name || null;
    case 'mrn':
      return item.patient?.mrn || null;
    case 'duration':
      return recordingDurationMs(item);
  }
}

function toTimestamp(value: string | null): number | null {
  if (!value) return null;

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp;
}

function compareValues(a: SortValue, b: SortValue, direction: number): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;

  if (typeof a === 'number' && typeof b === 'number') {
    return (a - b) * direction;
  }

  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: 'base',
  }) * direction;
}