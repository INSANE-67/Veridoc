"use server";

import { getSiteUrl } from "@/lib/env";
import { generateUniqueCertificateCodes } from "@/lib/certificates/code";
import { sha256Hex } from "@/lib/certificates/hash";
import { buildCertificatePdf } from "@/lib/certificates/pdf";
import {
  MAX_CSV_ROWS,
  REQUIRED_CSV_HEADERS,
  validateCsvRows,
  type ValidatedCertificateRow,
} from "@/lib/csv/validate";
import { createClient } from "@/lib/supabase/server";

export type IssuedCertificateRecord = {
  id: string;
  certificate_code: string;
  recipient_name: string;
  recipient_ref: string;
  title: string;
  institution_id: string;
};

export type IssueCertificatesResult =
  | {
      ok: true;
      certificates: IssuedCertificateRecord[];
    }
  | {
      ok: false;
      error: string;
      rowErrors?: string[];
    };

type InstitutionRecord = {
  id: string;
  name: string;
  status: string;
};

type ExistingCertificateRef = {
  recipient_ref: string;
  title: string;
};

type PreparedCertificate = {
  certificate_code: string;
  institution_id: string;
  recipient_name: string;
  recipient_ref: string;
  title: string;
  issue_date: string;
  file_hash: string;
  pdf_bytes: Uint8Array;
};

const UPLOAD_BATCH_SIZE = 10;

export async function issueCertificates(
  rows: ValidatedCertificateRow[]
): Promise<IssueCertificatesResult> {
  try {
    if (!Array.isArray(rows) || rows.length === 0) {
      return {
        ok: false,
        error: "No certificate rows were provided.",
      };
    }

    if (rows.length > MAX_CSV_ROWS) {
      return {
        ok: false,
        error: `Too many rows: maximum ${MAX_CSV_ROWS} certificates can be issued at once.`,
      };
    }

    const siteUrl = getSiteUrl();
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        ok: false,
        error: "You must be signed in to issue certificates.",
      };
    }

    const { data: institution, error: institutionError } = await supabase
      .from("institutions")
      .select("id, name, status")
      .eq("user_id", user.id)
      .maybeSingle<InstitutionRecord>();

    if (institutionError || !institution) {
      return {
        ok: false,
        error: "Unable to load your institution profile.",
      };
    }

    if (institution.status !== "approved") {
      return {
        ok: false,
        error: "Your institution must be approved before issuing certificates.",
      };
    }

    const rawRows: string[][] = [
      [...REQUIRED_CSV_HEADERS],
      ...rows.map((row) => [
        typeof row?.name === "string" ? row.name : "",
        typeof row?.roll_number === "string" ? row.roll_number : "",
        typeof row?.course_title === "string" ? row.course_title : "",
        typeof row?.issue_date === "string" ? row.issue_date : "",
      ]),
    ];

    const validation = validateCsvRows(rawRows);
    if (!validation.ok) {
      const formattedErrors = validation.rowErrors.map((err) => {
        const sourceRow = rows[err.row - 2];
        const displayRow =
          sourceRow &&
          typeof sourceRow.rowNumber === "number" &&
          Number.isInteger(sourceRow.rowNumber) &&
          sourceRow.rowNumber >= 2
            ? sourceRow.rowNumber
            : err.row;
        return `Row ${displayRow}, ${err.column}: ${err.message}`;
      });

      return {
        ok: false,
        error:
          validation.fileError ??
          "Submitted certificate data failed validation.",
        rowErrors: formattedErrors.length > 0 ? formattedErrors : undefined,
      };
    }

    const validatedRows = validation.rows.map((row, index) => {
      const sourceRow = rows[index];
      const displayRow =
        sourceRow &&
        typeof sourceRow.rowNumber === "number" &&
        Number.isInteger(sourceRow.rowNumber) &&
        sourceRow.rowNumber >= 2
          ? sourceRow.rowNumber
          : row.rowNumber;
      return {
        ...row,
        rowNumber: displayRow,
      };
    });

    const uniqueRollNumbers = Array.from(
      new Set(validatedRows.map((row) => row.roll_number))
    );

    const existingRows: ExistingCertificateRef[] = [];
    for (let i = 0; i < uniqueRollNumbers.length; i += 100) {
      const rollBatch = uniqueRollNumbers.slice(i, i + 100);
      const { data: batchData, error: existingError } = await supabase
        .from("certificates")
        .select("recipient_ref, title")
        .eq("institution_id", institution.id)
        .eq("status", "valid")
        .in("recipient_ref", rollBatch)
        .returns<ExistingCertificateRef[]>();

      if (existingError) {
        return {
          ok: false,
          error: "Could not check existing certificates.",
        };
      }

      if (batchData) {
        existingRows.push(...batchData);
      }
    }

    const existingSet = new Set(
      existingRows.map(
        (item) =>
          `${item.recipient_ref.trim().toLowerCase()}\u0000${item.title
            .trim()
            .toLowerCase()}`
      )
    );

    const duplicateErrors: string[] = [];
    for (const row of validatedRows) {
      const key = `${row.roll_number.toLowerCase()}\u0000${row.course_title.toLowerCase()}`;
      if (existingSet.has(key)) {
        duplicateErrors.push(
          `Row ${row.rowNumber}: already issued (${row.roll_number}, ${row.course_title})`
        );
      }
    }

    if (duplicateErrors.length > 0) {
      return {
        ok: false,
        error: "Some certificates have already been issued.",
        rowErrors: duplicateErrors,
      };
    }

    const codes = generateUniqueCertificateCodes(validatedRows.length);
    const prepared: PreparedCertificate[] = [];

    for (let i = 0; i < validatedRows.length; i += 1) {
      const row = validatedRows[i];
      const code = codes[i];
      const pdfBytes = await buildCertificatePdf({
        institutionName: institution.name,
        recipientName: row.name,
        rollNumber: row.roll_number,
        courseTitle: row.course_title,
        issueDate: row.issue_date,
        certificateCode: code,
        siteUrl,
      });
      const fileHash = sha256Hex(pdfBytes);

      prepared.push({
        certificate_code: code,
        institution_id: institution.id,
        recipient_name: row.name,
        recipient_ref: row.roll_number,
        title: row.course_title,
        issue_date: row.issue_date,
        file_hash: fileHash,
        pdf_bytes: pdfBytes,
      });
    }

    for (let i = 0; i < prepared.length; i += UPLOAD_BATCH_SIZE) {
      const batch = prepared.slice(i, i + UPLOAD_BATCH_SIZE);
      const uploadResults = await Promise.all(
        batch.map((item) =>
          supabase.storage
            .from("certificate-pdfs")
            .upload(`${item.institution_id}/${item.certificate_code}.pdf`, item.pdf_bytes, {
              contentType: "application/pdf",
              upsert: false,
            })
        )
      );

      const failedUpload = uploadResults.find((result) => result.error !== null);
      if (failedUpload?.error) {
        return {
          ok: false,
          error: "Could not upload one or more certificate PDFs.",
        };
      }
    }

    const insertPayload = prepared.map((item) => ({
      certificate_code: item.certificate_code,
      institution_id: item.institution_id,
      recipient_name: item.recipient_name,
      recipient_ref: item.recipient_ref,
      title: item.title,
      issue_date: item.issue_date,
      file_hash: item.file_hash,
    }));

    const { data: insertedRows, error: insertError } = await supabase
      .from("certificates")
      .insert(insertPayload)
      .select(
        "id, certificate_code, recipient_name, recipient_ref, title, institution_id"
      )
      .returns<IssuedCertificateRecord[]>();

    if (insertError) {
      if (insertError.code === "23505") {
        return {
          ok: false,
          error:
            "Some certificates already exist for the same roll number and course title.",
        };
      }
      return {
        ok: false,
        error: "Could not save the certificate records.",
      };
    }

    if (!insertedRows || insertedRows.length !== prepared.length) {
      return {
        ok: false,
        error: "Could not save the certificate records.",
      };
    }

    return {
      ok: true,
      certificates: insertedRows,
    };
  } catch {
    return {
      ok: false,
      error: "Something went wrong while issuing certificates. Please try again.",
    };
  }
}
