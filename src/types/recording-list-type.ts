export interface MyRecordingsResponse {
  items: MyRecordingItem[];
  isTruncated: boolean;
  patientDataUnavailable: boolean;
}

export interface MyRecordingItem {
  recording: {
    recordingId: string;
    startedAt: string;
    stoppedAt: string | null;
  };
  patient: {
    name: string;
    mrn: string;
    phone: string | null;
    email: string | null;
  } | null;
}