import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type PublicCertificateInfo = {
  certificate_code: string;
  recipient_name: string;
  title: string;
  issue_date: string;
  institution_name: string;
};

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

export function formatIssueDate(isoDate: string): string {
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

function CertificateDetails({
  certificate,
  tone,
}: {
  certificate: PublicCertificateInfo;
  tone: "valid" | "red";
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

export function ValidCertificateCard({
  certificate,
}: {
  certificate: PublicCertificateInfo;
}) {
  return (
    <Card className="border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="size-5 shrink-0" />
          <span>Valid certificate</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <CertificateDetails certificate={certificate} tone="valid" />
      </CardContent>
    </Card>
  );
}

export function RevokedCertificateCard({
  certificate,
}: {
  certificate: PublicCertificateInfo;
}) {
  return (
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
        <CertificateDetails certificate={certificate} tone="red" />
      </CardContent>
    </Card>
  );
}

export function NotFoundCertificateCard({
  message = "No certificate with this ID exists. Check the certificate ID and try again.",
  suggestion,
}: {
  message?: string;
  suggestion?: string;
}) {
  return (
    <Card className="border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
          <AlertTriangle className="size-5 shrink-0" />
          <span>Certificate not found</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p className="text-sm text-amber-900 dark:text-amber-200">{message}</p>
        {suggestion ? (
          <p className="text-sm text-amber-900 dark:text-amber-200">
            {suggestion}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function TamperedCertificateCard({
  certificate,
}: {
  certificate: PublicCertificateInfo;
}) {
  return (
    <Card className="border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-red-900 dark:text-red-200">
          <XCircle className="size-5 shrink-0" />
          <span>This file does not match the original</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-red-900 dark:text-red-200">
          The certificate ID inside this file belongs to a real certificate, but
          the file has been changed since it was issued.
        </p>
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-red-950 dark:text-red-100">
            The original certificate with this ID was issued to:
          </p>
          <CertificateDetails certificate={certificate} tone="red" />
        </div>
      </CardContent>
    </Card>
  );
}
