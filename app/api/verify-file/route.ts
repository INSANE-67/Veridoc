import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { sha256Hex } from "@/lib/certificates/hash";
import { checkRequestRateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const MAX_VERIFY_PDF_BYTES = 2 * 1024 * 1024;
const MAX_CONTENT_LENGTH_BYTES = 2_150_000;
const CERTIFICATE_CODE_REGEX = /^VD-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/;

type RpcCertificateRow = {
  certificate_code: string;
  recipient_name: string;
  title: string;
  issue_date: string;
  institution_name: string;
  status: string;
};

type PublicCertificateInfo = {
  certificate_code: string;
  recipient_name: string;
  title: string;
  issue_date: string;
  institution_name: string;
};

function hasPdfHeader(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

function toPublicCertificate(row: RpcCertificateRow): PublicCertificateInfo {
  return {
    certificate_code: row.certificate_code,
    recipient_name: row.recipient_name,
    title: row.title,
    issue_date: row.issue_date,
    institution_name: row.institution_name,
  };
}

async function extractEmbeddedCode(bytes: Uint8Array): Promise<string | null> {
  try {
    const pdfDoc = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
    });

    const subject = pdfDoc.getSubject()?.trim().toUpperCase() ?? "";
    if (CERTIFICATE_CODE_REGEX.test(subject)) {
      return subject;
    }

    const keywords = pdfDoc.getKeywords() ?? "";
    const tokens = keywords.trim().toUpperCase().split(/[\s,;]+/);
    const matched = tokens.find((token) => CERTIFICATE_CODE_REGEX.test(token));
    return matched ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const rateLimit = checkRequestRateLimit(request.headers);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Too many verification attempts. Please wait a minute and try again.",
        },
        { status: 429 }
      );
    }

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader !== null) {
      const contentLength = Number(contentLengthHeader);
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_CONTENT_LENGTH_BYTES
      ) {
        return NextResponse.json(
          { error: "File is too large. Maximum allowed size is 2 MB." },
          { status: 413 }
        );
      }
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid upload request. Please submit a PDF file." },
        { status: 400 }
      );
    }

    const fileEntry = formData.get("file");
    if (!fileEntry || !(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Please select a PDF file to verify." },
        { status: 400 }
      );
    }

    if (fileEntry.size === 0) {
      return NextResponse.json(
        { error: "The uploaded file is empty." },
        { status: 400 }
      );
    }

    if (fileEntry.size > MAX_VERIFY_PDF_BYTES) {
      return NextResponse.json(
        { error: "File is too large. Maximum allowed size is 2 MB." },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    if (bytes.byteLength > MAX_VERIFY_PDF_BYTES) {
      return NextResponse.json(
        { error: "File is too large. Maximum allowed size is 2 MB." },
        { status: 400 }
      );
    }

    if (!hasPdfHeader(bytes)) {
      return NextResponse.json(
        { error: "This file is not a valid PDF." },
        { status: 400 }
      );
    }

    const fileHash = sha256Hex(bytes);
    const supabase = await createClient();

    const { data: hashData, error: hashError } = await supabase.rpc(
      "verify_hash",
      { p_hash: fileHash }
    );

    if (hashError) {
      return NextResponse.json(
        { error: "Verification is temporarily unavailable. Please try again shortly." },
        { status: 500 }
      );
    }

    const hashRows = Array.isArray(hashData)
      ? (hashData as RpcCertificateRow[])
      : [];

    if (hashRows.length > 0) {
      const match = hashRows[0];
      if (match.status === "valid" || match.status === "revoked") {
        return NextResponse.json({
          status: match.status,
          certificate: toPublicCertificate(match),
        });
      }
      return NextResponse.json(
        { error: "Verification is temporarily unavailable. Please try again shortly." },
        { status: 500 }
      );
    }

    const embeddedCode = await extractEmbeddedCode(bytes);
    if (!embeddedCode) {
      return NextResponse.json({ status: "not_found" });
    }

    const { data: codeData, error: codeError } = await supabase.rpc(
      "verify_certificate",
      { p_code: embeddedCode }
    );

    if (codeError) {
      return NextResponse.json(
        { error: "Verification is temporarily unavailable. Please try again shortly." },
        { status: 500 }
      );
    }

    const codeRows = Array.isArray(codeData)
      ? (codeData as RpcCertificateRow[])
      : [];

    if (codeRows.length === 0) {
      return NextResponse.json({ status: "not_found" });
    }

    return NextResponse.json({
      status: "tampered",
      certificate: toPublicCertificate(codeRows[0]),
    });
  } catch {
    return NextResponse.json(
      { error: "Verification is temporarily unavailable. Please try again shortly." },
      { status: 500 }
    );
  }
}
