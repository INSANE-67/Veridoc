import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CERTIFICATE_CODE_REGEX = /^VD-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

type VerifyPageProps = {
  searchParams: Promise<{ code?: string | string[] }>;
};

type VerifyCertificateRow = {
  certificate_code: string;
  recipient_name: string;
  title: string;
  issue_date: string;
  institution_name: string;
  status: string;
  file_hash: string;
};

type VerificationLookupState =
  | { kind: "idle" }
  | { kind: "invalid_format" }
  | { kind: "error" }
  | { kind: "not_found" }
  | { kind: "valid"; certificate: VerifyCertificateRow }
  | { kind: "revoked"; certificate: VerifyCertificateRow };

function extractCodeParam(
  value: string | string[] | undefined
): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }
  return undefined;
}

function formatIssueDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }
  const year = match[1];
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTHS[monthIndex];
  if (!monthName || Number.isNaN(day)) {
    return isoDate;
  }
  return `${day} ${monthName} ${year}`;
}

export async function generateMetadata({
  searchParams,
}: VerifyPageProps): Promise<Metadata> {
  const resolved = await searchParams;
  const rawCode = extractCodeParam(resolved.code);
  const hasCode = Boolean(rawCode && rawCode.trim().length > 0);

  return {
    title: "Verify a certificate | Veridoc",
    ...(hasCode
      ? {
          robots: {
            index: false,
            follow: false,
          },
        }
      : {}),
  };
}

async function lookupCertificate(
  normalizedCode: string
): Promise<VerificationLookupState> {
  if (!normalizedCode) {
    return { kind: "idle" };
  }

  if (!CERTIFICATE_CODE_REGEX.test(normalizedCode)) {
    return { kind: "invalid_format" };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("verify_certificate", {
      p_code: normalizedCode,
    });

    if (error) {
      return { kind: "error" };
    }

    const rows = Array.isArray(data) ? (data as VerifyCertificateRow[]) : [];
    if (rows.length === 0) {
      return { kind: "not_found" };
    }

    const certificate = rows[0];
    if (certificate.status === "valid") {
      return { kind: "valid", certificate };
    }

    if (certificate.status === "revoked") {
      return { kind: "revoked", certificate };
    }

    return { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

function CertificateDetails({
  certificate,
  tone,
}: {
  certificate: VerifyCertificateRow;
  tone: "valid" | "revoked";
}) {
  const labelClass =
    tone === "valid"
      ? "text-emerald-800/80 dark:text-emerald-300/80"
      : "text-red-800/80 dark:text-red-300/80";
  const valueClass =
    tone === "valid"
      ? "font-medium text-emerald-950 dark:text-emerald-100"
      : "font-medium text-red-950 dark:text-red-100";

  return (
    <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <div>
        <dt className={labelClass}>Recipient</dt>
        <dd className={valueClass}>{certificate.recipient_name}</dd>
      </div>
      <div>
        <dt className={labelClass}>Course or title</dt>
        <dd className={valueClass}>{certificate.title}</dd>
      </div>
      <div>
        <dt className={labelClass}>Issue date</dt>
        <dd className={valueClass}>{formatIssueDate(certificate.issue_date)}</dd>
      </div>
      <div>
        <dt className={labelClass}>Issuing institution</dt>
        <dd className={valueClass}>{certificate.institution_name}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className={labelClass}>Certificate ID</dt>
        <dd className={`font-mono ${valueClass}`}>
          {certificate.certificate_code}
        </dd>
      </div>
    </dl>
  );
}

async function VerifyContent({ searchParams }: VerifyPageProps) {
  await connection();
  const resolved = await searchParams;
  const rawCode = extractCodeParam(resolved.code);
  const normalizedCode = rawCode ? rawCode.trim().toUpperCase() : "";
  const lookup = await lookupCertificate(normalizedCode);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Verify a certificate</h1>
          </CardTitle>
          <CardDescription>
            Enter a Veridoc certificate ID to confirm whether it was issued by a
            registered institution and check its current status.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action="/verify" method="get" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="code">Certificate ID</Label>
              <Input
                id="code"
                name="code"
                type="text"
                placeholder="VD-XXXXXXXXXX"
                defaultValue={normalizedCode}
                autoComplete="off"
              />
            </div>
            <div>
              <Button type="submit">Verify</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {lookup.kind === "invalid_format" ? (
        <Card className="border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="size-5 shrink-0" />
              <span>Invalid certificate ID</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-amber-900 dark:text-amber-200">
              This is not a valid Veridoc certificate ID format. Certificate IDs
              begin with VD- followed by 10 uppercase letters or digits.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {lookup.kind === "error" ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-destructive">
              Verification unavailable
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p role="alert" className="text-sm text-destructive">
              Verification is temporarily unavailable. Please try again shortly.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {lookup.kind === "not_found" ? (
        <Card className="border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="size-5 shrink-0" />
              <span>Certificate not found</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-amber-900 dark:text-amber-200">
              No certificate with this ID exists. Check the certificate ID and
              try again.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {lookup.kind === "valid" ? (
        <Card className="border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="size-5 shrink-0" />
              <span>Valid certificate</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CertificateDetails
              certificate={lookup.certificate}
              tone="valid"
            />
          </CardContent>
        </Card>
      ) : null}

      {lookup.kind === "revoked" ? (
        <Card className="border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-900 dark:text-red-200">
              <XCircle className="size-5 shrink-0" />
              <span>Certificate revoked</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-red-900 dark:text-red-200">
              The issuing institution has cancelled this certificate.
            </p>
            <CertificateDetails
              certificate={lookup.certificate}
              tone="revoked"
            />
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}

export default function VerifyPage({ searchParams }: VerifyPageProps) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 p-6">
      <Suspense
        fallback={
          <Card>
            <CardHeader>
              <CardTitle>
                <h1>Verify a certificate</h1>
              </CardTitle>
              <CardDescription>
                Checking certificate verification status...
              </CardDescription>
            </CardHeader>
          </Card>
        }
      >
        <VerifyContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
