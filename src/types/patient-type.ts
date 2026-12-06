// Mirrors ClinicalService.Api contracts. Patient data: never log these objects.

export type Sex = 'Unknown' | 'Male' | 'Female' | 'Other';

export type SexByBirth = 'Unknown' | 'Male' | 'Female' | 'Intersex' | 'AskedButDeclined';

export type PatientBulkOutcome = 'Created' | 'Reactivated' | 'AlreadyExists' | 'DuplicateInList';

export interface PatientRequest {
  name: string;
  doB: string;                 // 'yyyy-MM-dd' (DateOnly), e.g. from <input type="date">.value
  sex: Sex | null;
  sexByBirth: SexByBirth | null;
  title: string | null;
  mrn: string;
  email: string | null;
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;  
}

export interface PatientResponse extends PatientRequest {
  patientId: string;
  organizationId: string;
  createdAt: string;           // ISO UTC
  lastModifiedAt: string | null;
  recordingCount: number;
}

export interface SearchPatientsRequest {
  mrn?: string | null;
  email?: string | null;
  phone?: string | null;
  name?: string | null;        // whole words, all must match
  pageNumber?: number;         // default 1
  pageSize?: number;           // default 50, max 500
}

export interface CreatePatientsItemResponse {
  index: number;               // position in the request list
  patientId: string | null;
  outcome: PatientBulkOutcome;
}

export interface CreatePatientsResponse {
  created: number;
  reactivated: number;
  rejected: number;
  items: CreatePatientsItemResponse[];
}