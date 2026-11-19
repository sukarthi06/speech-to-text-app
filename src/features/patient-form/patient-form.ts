import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { email, form, FormField, FormRoot, maxLength, required, validate } from '@angular/forms/signals';
import { PatientRequest, Sex, SexByBirth } from '../../types/patient-type';

// Form fields are plain strings ('' = empty) so inputs bind cleanly
interface PatientFormModel {
  title: string;
  name: string;
  mrn: string;
  doB: string;                 // 'yyyy-MM-dd' from <input type="date">
  sex: Sex | '';
  sexByBirth: SexByBirth | '';
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
}

// Patient data: kept in memory only. No console logging, no browser storage, no drafts.
// Shared by add and edit: the parent passes `initial` (null for add) and handles the API call.
@Component({
  selector: 'app-patient-form',
  imports: [FormRoot, FormField],
  templateUrl: './patient-form.html',
  styleUrl: './patient-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientForm {
  readonly initial = input<PatientRequest | null>(null);
  readonly submitLabel = input('Save patient');
  readonly saving = input(false);
  readonly serverError = input<string | null>(null);   // e.g. duplicate MRN from the API

  readonly submitted = output<PatientRequest>();
  readonly cancelled = output<void>();

  protected readonly sexOptions: { value: Sex; label: string }[] = [
    { value: 'Male', label: 'Male' },
    { value: 'Female', label: 'Female' },
    { value: 'Other', label: 'Other' },
    { value: 'Unknown', label: 'Unknown' },
  ];

  protected readonly sexByBirthOptions: { value: SexByBirth; label: string }[] = [
    { value: 'Male', label: 'Male' },
    { value: 'Female', label: 'Female' },
    { value: 'Intersex', label: 'Intersex' },
    { value: 'Unknown', label: 'Unknown' },
    { value: 'AskedButDeclined', label: 'Asked but declined' },
  ];

  private readonly titles = ['Mr.', 'Mrs.', 'Ms.', 'Miss', 'Mx.', 'Dr.', 'Prof.'];

  // Resets automatically whenever `initial` changes (add vs edit)
  private readonly model = linkedSignal(() => toFormModel(this.initial()));

  // Same rules as the API's PatientRequestValidator
  protected readonly patientForm = form(
    this.model,
    (p) => {
      required(p.name, { message: 'Full name is required.' });
      maxLength(p.name, 200, { message: 'Full name can be at most 200 characters.' });

      required(p.mrn, { message: 'MRN is required.' });
      maxLength(p.mrn, 50, { message: 'MRN can be at most 50 characters.' });

      required(p.doB, { message: 'Date of birth is required.' });
      validate(p.doB, ({ value }) => {
        const doB = value();
        if (!doB) return undefined;
        if (doB > todayUtc()) return { kind: 'futureDate', message: "Date of birth can't be in the future." };
        if (doB < '1900-01-01') return { kind: 'tooOld', message: 'Date of birth is not valid.' };
        return undefined;
      });

      email(p.email, { message: 'Enter a valid email address.' });
      maxLength(p.email, 254, { message: 'Email can be at most 254 characters.' });

      validate(p.phone, ({ value }) => isTenDigitPhone(value())
        ? undefined
        : { kind: 'phone', message: 'Phone must be a 10-digit number without a country code.' });

      maxLength(p.title, 20, { message: 'Title can be at most 20 characters.' });
      maxLength(p.addressLine1, 200, { message: 'Address line 1 can be at most 200 characters.' });
      maxLength(p.addressLine2, 200, { message: 'Address line 2 can be at most 200 characters.' });
      maxLength(p.city, 100, { message: 'City can be at most 100 characters.' });
      maxLength(p.state, 50, { message: 'State can be at most 50 characters.' });
      maxLength(p.zip, 20, { message: 'Zip can be at most 20 characters.' });
    },
    {
      submission: {
        action: async () => this.submitted.emit(toRequest(this.model())),
      },
    },
  );

  // Keeps an existing title that isn't in the list (e.g. from an upload) selectable when editing
  protected readonly titleOptions = computed(() => {
    const current = this.patientForm.title().value();
    return current && !this.titles.includes(current) ? [...this.titles, current] : this.titles;
  });

  // On leaving the phone field: 10 valid digits become 555-123-4567
  protected formatPhone(): void {
    const field = this.patientForm.phone();
    const value = field.value();
    if (value.trim() === '' || !isTenDigitPhone(value)) return;

    const d = value.replace(/\D/g, '');
    field.value.set(`${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`);
  }
  
}

function toFormModel(p: PatientRequest | null): PatientFormModel {
  return {
    title: p?.title ?? '',
    name: p?.name ?? '',
    mrn: p?.mrn ?? '',
    doB: p?.doB ?? '',
    sex: p?.sex ?? '',
    sexByBirth: p?.sexByBirth ?? '',
    email: p?.email ?? '',
    phone: p?.phone ?? '',
    addressLine1: p?.addressLine1 ?? '',
    addressLine2: p?.addressLine2 ?? '',
    city: p?.city ?? '',
    state: p?.state ?? '',
    zip: p?.zip ?? '',
  };
}

// Blank text becomes null, matching how the API treats optional fields
function toRequest(m: PatientFormModel): PatientRequest {
  const clean = (v: string) => (v.trim() === '' ? null : v.trim());
  return {
    title: clean(m.title),
    name: m.name.trim(),
    mrn: m.mrn.trim(),
    doB: m.doB,
    sex: m.sex === '' ? null : m.sex,
    sexByBirth: m.sexByBirth === '' ? null : m.sexByBirth,
    email: clean(m.email),
    phone: clean(m.phone),
    addressLine1: clean(m.addressLine1),
    addressLine2: clean(m.addressLine2),
    city: clean(m.city),
    state: clean(m.state),
    zip: clean(m.zip),
  };
}

// Same rule as the API's TenDigitPhone: empty is fine; otherwise digits, spaces, - ( ) . and exactly 10 digits
function isTenDigitPhone(value: string): boolean {
  if (value.trim() === '') return true;
  return /^[0-9 ()\-.]+$/.test(value) && (value.match(/\d/g)?.length ?? 0) === 10;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}