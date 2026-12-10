export const REQUIRED_CSV_HEADERS = [
  "name",
  "roll_number",
  "course_title",
  "issue_date",
] as const;

export const MAX_CSV_ROWS = 200;
export const MAX_CSV_FILE_SIZE_BYTES = 1024 * 1024;

export type CsvColumnName = (typeof REQUIRED_CSV_HEADERS)[number];

export type ValidatedCertificateRow = {
  rowNumber: number;
  name: string;
  roll_number: string;
  course_title: string;
  issue_date: string;
};

export type CsvRowError = {
  row: number;
  column: CsvColumnName;
  message: string;
};

export type CsvValidationResult =
  | {
      ok: true;
      rows: ValidatedCertificateRow[];
    }
  | {
      ok: false;
      fileError: string | null;
      missingHeaders: CsvColumnName[];
      rowErrors: CsvRowError[];
    };

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const LATIN1_PRINTABLE_REGEX = /^[\u0020-\u007E\u00A0-\u00FF]+$/;

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isRealCalendarDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isRowEmpty(row: string[]): boolean {
  return row.every((cell) => cell.trim() === "");
}

function normalizeHeaderCell(cell: string, index: number): string {
  const cleaned = index === 0 ? cell.replace(/^\uFEFF/, "") : cell;
  return cleaned.trim().toLowerCase();
}

export function validateCsvRows(
  rawRows: string[][],
  todayIso: string = getLocalTodayIso()
): CsvValidationResult {
  if (rawRows.length === 0 || isRowEmpty(rawRows[0])) {
    return {
      ok: false,
      fileError: "The CSV file is empty or missing a header row.",
      missingHeaders: [...REQUIRED_CSV_HEADERS],
      rowErrors: [],
    };
  }

  const headerRow = rawRows[0].map((cell, index) =>
    normalizeHeaderCell(cell, index)
  );
  const headerIndexMap: Partial<Record<CsvColumnName, number>> = {};
  const duplicateHeaders: CsvColumnName[] = [];

  headerRow.forEach((header, index) => {
    if (
      (REQUIRED_CSV_HEADERS as readonly string[]).includes(header)
    ) {
      const column = header as CsvColumnName;
      if (headerIndexMap[column] !== undefined) {
        if (!duplicateHeaders.includes(column)) {
          duplicateHeaders.push(column);
        }
      } else {
        headerIndexMap[column] = index;
      }
    }
  });

  const missingHeaders = REQUIRED_CSV_HEADERS.filter(
    (column) => headerIndexMap[column] === undefined
  );

  if (missingHeaders.length > 0) {
    return {
      ok: false,
      fileError: `Missing required column(s): ${missingHeaders.join(", ")}.`,
      missingHeaders,
      rowErrors: [],
    };
  }

  if (duplicateHeaders.length > 0) {
    return {
      ok: false,
      fileError: `Duplicate required column(s): ${duplicateHeaders.join(", ")}.`,
      missingHeaders: [],
      rowErrors: [],
    };
  }

  const nameIndex = headerIndexMap.name as number;
  const rollIndex = headerIndexMap.roll_number as number;
  const courseIndex = headerIndexMap.course_title as number;
  const dateIndex = headerIndexMap.issue_date as number;

  const validRows: ValidatedCertificateRow[] = [];
  const rowErrors: CsvRowError[] = [];
  const seenPairs = new Map<string, number>();
  let dataRowCount = 0;

  for (let i = 1; i < rawRows.length; i += 1) {
    const rawRow = rawRows[i];
    if (!rawRow || isRowEmpty(rawRow)) {
      continue;
    }

    dataRowCount += 1;
    if (dataRowCount > MAX_CSV_ROWS) {
      return {
        ok: false,
        fileError: `Too many rows: this file has more than the maximum of ${MAX_CSV_ROWS} data rows.`,
        missingHeaders: [],
        rowErrors: [],
      };
    }

    const rowNumber = i + 1;
    const name = (rawRow[nameIndex] ?? "").trim();
    const rollNumber = (rawRow[rollIndex] ?? "").trim();
    const courseTitle = (rawRow[courseIndex] ?? "").trim();
    const issueDate = (rawRow[dateIndex] ?? "").trim();

    let rowHasError = false;

    if (name.length < 2 || name.length > 150) {
      rowErrors.push({
        row: rowNumber,
        column: "name",
        message: "must be between 2 and 150 characters.",
      });
      rowHasError = true;
    } else if (!LATIN1_PRINTABLE_REGEX.test(name)) {
      rowErrors.push({
        row: rowNumber,
        column: "name",
        message:
          "contains characters that cannot be printed on the certificate, use English letters.",
      });
      rowHasError = true;
    }

    if (rollNumber.length < 1 || rollNumber.length > 50) {
      rowErrors.push({
        row: rowNumber,
        column: "roll_number",
        message: "must be between 1 and 50 characters.",
      });
      rowHasError = true;
    } else if (!LATIN1_PRINTABLE_REGEX.test(rollNumber)) {
      rowErrors.push({
        row: rowNumber,
        column: "roll_number",
        message:
          "contains characters that cannot be printed on the certificate, use English letters.",
      });
      rowHasError = true;
    }

    if (courseTitle.length < 2 || courseTitle.length > 200) {
      rowErrors.push({
        row: rowNumber,
        column: "course_title",
        message: "must be between 2 and 200 characters.",
      });
      rowHasError = true;
    } else if (!LATIN1_PRINTABLE_REGEX.test(courseTitle)) {
      rowErrors.push({
        row: rowNumber,
        column: "course_title",
        message:
          "contains characters that cannot be printed on the certificate, use English letters.",
      });
      rowHasError = true;
    }

    const dateMatch = ISO_DATE_REGEX.exec(issueDate);
    if (!dateMatch) {
      rowErrors.push({
        row: rowNumber,
        column: "issue_date",
        message: "use the format YYYY-MM-DD, for example 2026-12-10.",
      });
      rowHasError = true;
    } else {
      const year = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const day = Number(dateMatch[3]);

      if (!isRealCalendarDate(year, month, day)) {
        rowErrors.push({
          row: rowNumber,
          column: "issue_date",
          message: "must be a valid calendar date.",
        });
        rowHasError = true;
      } else if (issueDate > todayIso) {
        rowErrors.push({
          row: rowNumber,
          column: "issue_date",
          message: "cannot be in the future.",
        });
        rowHasError = true;
      }
    }

    if (rollNumber.length > 0 && courseTitle.length > 0) {
      const duplicateKey = `${rollNumber.toLowerCase()}\u0000${courseTitle.toLowerCase()}`;
      const firstSeenRow = seenPairs.get(duplicateKey);
      if (firstSeenRow !== undefined) {
        rowErrors.push({
          row: rowNumber,
          column: "roll_number",
          message: `duplicate roll_number and course_title (already used on row ${firstSeenRow}).`,
        });
        rowHasError = true;
      } else {
        seenPairs.set(duplicateKey, rowNumber);
      }
    }

    if (!rowHasError) {
      validRows.push({
        rowNumber,
        name,
        roll_number: rollNumber,
        course_title: courseTitle,
        issue_date: issueDate,
      });
    }
  }

  if (dataRowCount === 0) {
    return {
      ok: false,
      fileError: "The CSV file contains headers only and no data rows.",
      missingHeaders: [],
      rowErrors: [],
    };
  }

  if (rowErrors.length > 0) {
    return {
      ok: false,
      fileError: null,
      missingHeaders: [],
      rowErrors,
    };
  }

  return {
    ok: true,
    rows: validRows,
  };
}
