# Patients feature (client)

Route `/patients` (guarded by `authGuard`, lazy-loaded). Talks to ClinicalService.Api through the
STT-ApiGateway at `/api/patients`. The gateway sets `X-Organization-Id` and `X-User-Id` from the JWT;
the client never sends them.

## Components (`src/features/`)

Each component has its own folder with separate `.ts`, `.html` and `.css` files (no inline templates or styles).

| Component | Folder | Job |
| --- | --- | --- |
| `Patients` | `patients/` | Page: grid, local search, sorting, paging, hosts the other components |
| `PatientUpload` | `patient-upload/` | Upload button for CSV / Excel, emits `started` and `completed` |
| `PatientActionSummary` | `patient-action-summary/` | Result banner for **upload and delete only** (add and edit happen in the popup) |
| `PatientSearch` | `patient-search/` | Single search box (`query` model) |
| `PatientForm` | `patient-form/` | Signal form shared by add and edit; rules mirror the API validator |
| `PatientDialog` | `patient-dialog/` | Native `<dialog>` for add (`openForAdd`) and edit (`openForEdit`) |
| `PatientDeleteDialog` | `patient-delete-dialog/` | Delete confirmation; 404 maps to `notFound` |

Supporting files: `services/patient-service.ts`, `types/patient-type.ts`, `utils/patient-file.ts`.

## Design decisions

- **Loading**: all patients load in batches of `batchSize = 100`, capped at `maxPatients = 5000`
  (footer says "showing the first N" when the cap is hit). A spinner shows in the grid while loading.
- **Search is local**, over the loaded result set. No API changes. One box matches name, MRN and email
  (partial, case-insensitive) and phone (digits only):
  - 1–2 digits: phone must **start with** them.
  - 3+ digits: digits may appear **anywhere** in the phone.
- **Sorting is local**: click a header for ascending, again for descending. Blank values always sort last.
  Phone sorts by digits; `doB` (`yyyy-MM-dd`) sorts as text; `localeCompare` with `numeric` and
  case-insensitive. Unsorted until a header is clicked.
- **Pipeline**: `patients` → `filteredPatients` (search) → `sortedPatients` (sort) → `pagedPatients` (page).
  Search and sort both reset to page 1.
- **Paging is local**: `pageSize` constant in `patients.ts` (currently 15). Footer: `Page [box] of N · M patients` on the left,
  `First | Previous | Next | Last` on the right. The box clamps to 1..pageCount; invalid input resets.
- **Column widths** are percentages with `table-layout: fixed` so columns don't jump when sorting or paging
  (Name 22, MRN 12, DoB 13, Sex 9, Phone 14, Email 25, Actions 5). Long values get an ellipsis.
  Table `min-width: 900px` scrolls sideways on small screens.
- **Grid interaction**: click or Enter on a row opens edit; last column is a delete icon only.
- **Paging stays in the patients page**, not in the action summary (summary reports results, paging is
  navigation). A reusable `app-pager` component is an option if another grid needs paging.
- **Phone input** formats 10 digits to `XXX-XXX-XXXX` on blur.
- **Upload**: `.csv` and `.xlsx`, max 5 MB and 1000 patients per file. Excel via
  `read-excel-file/browser`; dates use UTC getters. Banner messages reference row numbers only.

## Styling

Brand navy `--brand-blue #0b2e59` on buttons, table header and footer. Search box sits above the card,
right-aligned, on the page background. Placeholders are dimmed (`#b8bec7`) and disappear on focus.

## Patient data (PHI) rules

- Never put patient data in URLs, console logs or browser storage. Keep it in signals only.
- `autocomplete="off"` on patient fields.
- Messages and banners use row numbers, never names or other identifiers.
- The form is destroyed when the dialog closes.
- DoB is displayed with `date:'mediumDate':'UTC'`.

## Open items

- Reformat older phone values (for example `(555) 101-1037`) when the edit popup opens.
- Decide who can delete or manage patients (any org member, or specific roles).
- "Download template" link next to the Upload button.
- Idle timeout.
- `npm audit fix`, done as a separate change.
