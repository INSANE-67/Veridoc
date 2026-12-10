import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";
import { checkRequestRateLimit } from "@/lib/rate-limit";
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
import { PdfVerifier } from "./pdf-verifier";
import {
  NotFoundCertificateCard,
  RevokedCertificateCard,
  ValidCertificateCard,
  type PublicCertificateInfo,
} from "./verification-result-cards";

const CERTIFICATE_CODE_REGEX = /^VD-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/;

type VerifyPageProps = {
  searchParams: Promise<{ code?: string | string[] }>;
};

type VerifyCertificateRow = PublicCertificateInfo & {
  status: string;
  file_hash: string;
};

type VerificationLookupState =
  | { kind: "idle" }
  | { kind: "rate_limited" }
  | { kind: "invalid_format" }
  | { kind: "error" }
  | { kind: "not_found" }
  | { kind: "valid"; certificate: PublicCertificateInfo }
  | { kind: "revoked"; certificate: PublicCertificateInfo };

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

    const row = rows[0];
    const certificate: PublicCertificateInfo = {
      certificate_code: row.certificate_code,
      recipient_name: row.recipient_name,
      title: row.title,
      issue_date: row.issue_date,
      institution_name: row.institution_name,
    };

    if (row.status === "valid") {
      return { kind: "valid", certificate };
    }

    if (row.status === "revoked") {
      return { kind: "revoked", certificate };
    }

    return { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

async function VerifyContent({ searchParams }: VerifyPageProps) {
  await connection();
  const resolved = await searchParams;
  const rawCode = extractCodeParam(resolved.code);
  const normalizedCode = rawCode ? rawCode.trim().toUpperCase() : "";

  let lookup: VerificationLookupState = { kind: "idle" };
  if (normalizedCode) {
    const headerStore = await headers();
    const rateLimit = checkRequestRateLimit(headerStore);
    lookup = rateLimit.allowed
      ? await lookupCertificate(normalizedCode)
      : { kind: "rate_limited" };
  }

  return (
    <section aria-labelledby="verify-id-heading" className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 id="verify-id-heading">Verify a certificate</h1>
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

      {lookup.kind === "rate_limited" ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-destructive">
              Too many attempts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p role="alert" className="text-sm text-destructive">
              Too many verification attempts. Please wait a minute and try
              again.
            </p>
          </CardContent>
        </Card>
      ) : null}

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

      {lookup.kind === "not_found" ? <NotFoundCertificateCard /> : null}

      {lookup.kind === "valid" ? (
        <ValidCertificateCard certificate={lookup.certificate} />
      ) : null}

      {lookup.kind === "revoked" ? (
        <RevokedCertificateCard certificate={lookup.certificate} />
      ) : null}
    </section>
  );
}

export default function VerifyPage({ searchParams }: VerifyPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6">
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

      <div className="border-t border-border pt-8">
        <PdfVerifier />
      </div>
    </main>
  );
}
