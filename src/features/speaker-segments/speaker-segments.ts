import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { DiarizationChunk, SpeakerSegment } from '../../types/diarization-type';

@Component({
  selector: 'app-speaker-segments',
  templateUrl: './speaker-segments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './speaker-segments.css',
})
export class SpeakerSegments {
  readonly chunks = input<DiarizationChunk[] | null>(null);
  private readonly pageSize = 5;
  protected readonly segments = computed(() => {
    const merged: SpeakerSegment[] = [];

    for (const segment of this.chunks()?.flatMap(chunk => chunk.speakerSegments) ?? []) {
      const last = merged.at(-1);

      if (last?.speaker === segment.speaker) {
        merged[merged.length - 1] = { ...last, end: segment.end, text: `${last.text} ${segment.text}` };
      } else {
        merged.push(segment);
      }
    }

    return merged;
  });

  protected readonly selectedSpeaker = linkedSignal<DiarizationChunk[] | null, string | null>({
    source: this.chunks,
    computation: () => null,
  });

  protected readonly query = linkedSignal<DiarizationChunk[] | null, string>({
    source: this.chunks,
    computation: () => '',
  });

  protected readonly visibleSegments = computed(() => {
    const selected = this.selectedSpeaker();
    const query = this.query().trim().toLowerCase();
    return this.segments().filter(s =>
      (!selected || s.speaker === selected) &&
      (!query || s.text.toLowerCase().includes(query))
    );
  });

  protected readonly page = linkedSignal({
    source: this.visibleSegments,
    computation: () => 0,
  });

  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.visibleSegments().length / this.pageSize)));

  protected readonly pagedSegments = computed(() => {
    const start = this.page() * this.pageSize;
    return this.visibleSegments().slice(start, start + this.pageSize);
  });

  protected readonly pageNumbers = computed(() => {
    const count = this.pageCount();
    const start = Math.max(0, Math.min(this.page() - 2, count - 5));
    return Array.from({ length: Math.min(5, count) }, (_, i) => start + i);
  });

  protected goTo(page: number): void {
    this.page.set(Math.min(Math.max(page, 0), this.pageCount() - 1));
  }

  protected toggleSpeaker(speaker: string): void {
    this.selectedSpeaker.update(current => (current === speaker ? null : speaker));
  }
  
  protected readonly speakers = computed(() => [...new Set(this.segments().map(s => s.speaker))]);
  protected readonly duration = computed(() => this.segments().at(-1)?.end ?? 0);

  protected speakerClass(speaker: string): string {
    return `speaker-${(this.speakers().indexOf(speaker) % 4) + 1}`;
  }

  protected speakerName(speaker: string): string {
    return `Speaker ${this.speakers().indexOf(speaker) + 1}`;
  }

  protected formatTime(seconds: number): string {
    const total = Math.floor(seconds);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  // Splits the text so the template can wrap matches in <mark>. Builds plain text
  // pieces only, never HTML, because transcripts are patient data.
  protected highlight(text: string): { text: string; match: boolean }[] {
    const query = this.query().trim();
    if (!query) return [{ text, match: false }];

    const parts: { text: string; match: boolean }[] = [];
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    let position = 0;

    while (position < text.length) {
      const found = lowerText.indexOf(lowerQuery, position);
      if (found === -1) {
        parts.push({ text: text.slice(position), match: false });
        break;
      }
      if (found > position) parts.push({ text: text.slice(position, found), match: false });
      parts.push({ text: text.slice(found, found + query.length), match: true });
      position = found + query.length;
    }

    return parts;
  }
}