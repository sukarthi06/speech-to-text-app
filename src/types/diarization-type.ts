export interface SpeakerSegment {
  speaker: string;
  start: number;
  end: number;
  text: string;
}

export interface DiarizationChunk {
  sequenceNumber: number;
  speakerSegments: SpeakerSegment[];
}

export interface DiarizedStatus {
  recordingId: string;
  isDiarized: boolean;
}