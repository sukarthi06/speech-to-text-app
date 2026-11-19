import { PatientRequest, Sex, SexByBirth } from '../types/patient-type';

// Patient data: parsed in memory only. Errors carry row numbers, never cell values.
export const PATIENT_FILE_ACCEPT =
    '.csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const MAX_PATIENTS_PER_UPLOAD = 1000;

export interface PatientFileResult {
    patients: PatientRequest[];
    rowNumbers: number[];   // sheet/CSV line number per patient, used to report bulk outcomes
    errors: string[];
}

export async function readPatientFile(file: File): Promise<PatientFileResult> {
    const name = file.name.toLowerCase();

    if (name.endsWith('.csv')) {
        return rowsToPatients(parseCsv((await file.text()).replace(/^\uFEFF/, '')));   // strip Excel BOM
    }

    if (name.endsWith('.xlsx')) {
        try {
            // Loaded only when an Excel file is picked, so it isn't in the main bundle
            const { readSheet } = await import('read-excel-file/browser');
            const rows = await readSheet(file);      // first sheet only
            return rowsToPatients(rows.map(row => row.map(cellToString)));
        } catch {
            return failed("This Excel file couldn't be read. Check that it's a valid .xlsx file.");
        }
    }

    return failed('Upload a .csv or .xlsx file.');
}

// Shared by CSV and Excel: row 0 is the header, the rest are patients
function rowsToPatients(rows: string[][]): PatientFileResult {
    const result: PatientFileResult = { patients: [], rowNumbers: [], errors: [] };

    const header = (rows[0] ?? []).map(h => h.trim().toLowerCase());
    const col = (name: string) => header.indexOf(name);

    const missing = ['name', 'dob', 'mrn'].filter(h => col(h) < 0);
    if (missing.length) return failed(`Missing required column(s): ${missing.join(', ')}.`);

    // Keep the original line numbers: blank rows are skipped, not removed
    const dataRows = rows
        .map((cells, i) => ({ cells, line: i + 1 }))
        .slice(1)
        .filter(r => r.cells.some(c => c.trim() !== ''));

    if (dataRows.length === 0) return failed('The file has no patient rows.');
    if (dataRows.length > MAX_PATIENTS_PER_UPLOAD) {
        return failed(`A file can contain at most ${MAX_PATIENTS_PER_UPLOAD} patients.`);
    }

    for (const { cells, line } of dataRows) {
        const get = (name: string) => {
            const value = col(name) >= 0 ? (cells[col(name)] ?? '').trim() : '';
            return value === '' ? null : value;
        };

        const doB = get('dob');
        if (!doB || !/^\d{4}-\d{2}-\d{2}$/.test(doB)) {
            result.errors.push(`Row ${line}: date of birth must be a date or yyyy-MM-dd.`);
            continue;
        }

        result.patients.push({
            name: get('name') ?? '',
            doB,
            sex: get('sex') as Sex | null,
            sexByBirth: get('sexbybirth') as SexByBirth | null,
            title: get('title'),
            mrn: get('mrn') ?? '',
            email: get('email'),
            phone: get('phone'),
            addressLine1: get('addressline1'),
            addressLine2: get('addressline2'),
            city: get('city'),
            state: get('state'),
            zip: get('zip'),
        });
        result.rowNumbers.push(line);
    }

    return result;
}

// Excel cells arrive typed: Date for date cells, number for numeric cells
function cellToString(cell: unknown): string {
    if (cell === null || cell === undefined) return '';
    if (cell instanceof Date) {
        // Date-only cells come back as UTC midnight; read the UTC parts so the day can't shift
        const y = cell.getUTCFullYear();
        const m = String(cell.getUTCMonth() + 1).padStart(2, '0');
        const d = String(cell.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    return String(cell).trim();
}

function failed(message: string): PatientFileResult {
    return { patients: [], rowNumbers: [], errors: [message] };
}

// Minimal RFC 4180 parser. Keeps blank lines as empty rows so line numbers stay correct.
function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;

    const endRow = () => {
        row.push(field);
        rows.push(row);
        field = '';
        row = [];
    };

    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
            if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
            else if (c === '"') inQuotes = false;
            else field += c;
        } else if (c === '"') inQuotes = true;
        else if (c === ',') { row.push(field); field = ''; }
        else if (c === '\r' || c === '\n') {
            if (c === '\r' && text[i + 1] === '\n') i++;
            endRow();
        } else field += c;
    }
    if (field !== '' || row.length) endRow();
    return rows;
}