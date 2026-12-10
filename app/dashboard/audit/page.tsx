import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const PAGE_SIZE = 20;

type AuditPageProps = {
  searchParams: Promise<{
    page?: string | string[];
  }>;
};

type AdminRow = {
  user_id: string;
};

type InstitutionRow = {
  id: string;
  name: string;
  status: string;
};

type RelatedCertificate = {
  certificate_code: string;
  recipient_name: string;
};

type AuditLogRow = {
  id: number;
  action: string;
  details: Record<string, unknown> | null;
  created_at: string;
  certificates: RelatedCertificate | RelatedCertificate[] | null;
};

function extractPageParam(
  value: string | string[] | undefined
): string {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }
  return "";
}

function parsePageNumber(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return 1;
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return 1;
  }
  return parsed;
}

function formatIndianDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatActionLabel(action: string): string {
  if (action === "certificate_issued") {
    return "Certificate issued";
  }
  if (action === "certificate_revoked") {
    return "Certificate revoked";
  }
  if (action === "institution_approved") {
    return "Institution approved";
  }
  if (action === "institution_rejected") {
    return "Institution rejected";
  }
  if (action === "institution_pending") {
    return "Institution set to pending";
  }
  return action;
}

function extractRelatedCertificate(
  certificates: RelatedCertificate | RelatedCertificate[] | null
): RelatedCertificate | null {
  if (!certificates) {
    return null;
  }
  if (Array.isArray(certificates)) {
    return certificates[0] ?? null;
  }
  return certificates;
}

function extractRevokeReason(
  action: string,
  details: Record<string, unknown> | null
): string | null {
  if (action !== "certificate_revoked" || !details) {
    return null;
  }
  const reason = details.reason;
  if (typeof reason === "string" && reason.trim().length > 0) {
    return reason.trim();
  }
  return null;
}

function buildAuditHref(page: number): string {
  return page > 1 ? `/dashboard/audit?page=${page}` : "/dashboard/audit";
}

export default async function AuditPage({ searchParams }: AuditPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: adminRow } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle<AdminRow>();

  if (adminRow) {
    redirect("/admin");
  }

  const { data: institution, error: institutionError } = await supabase
    .from("institutions")
    .select("id, name, status")
    .eq("user_id", user.id)
    .maybeSingle<InstitutionRow>();

  if (institutionError || !institution) {
    return (
      <DashboardShell>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Audit Log
          </h1>
          <Link
            href="/dashboard"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "border-slate-200",
            })}
          >
            Back to dashboard
          </Link>
        </div>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle>Institution Profile Unavailable</CardTitle>
            <CardDescription>
              Unable to load your institution record.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p role="alert" className="text-sm text-destructive">
              Could not load your institution profile. Please try again.
            </p>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Return to dashboard
            </Link>
          </CardContent>
        </Card>
      </DashboardShell>
    );
  }

  if (institution.status !== "approved") {
    return (
      <DashboardShell institutionName={institution.name} isApproved={false}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Audit Log
          </h1>
          <Link
            href="/dashboard"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "border-slate-200",
            })}
          >
            Back to dashboard
          </Link>
        </div>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle>{institution.name}</CardTitle>
            <CardDescription>Approval required</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p className="text-sm text-muted-foreground">
              {institution.status === "pending"
                ? "Your institution registration is under review. The audit log is unavailable until your institution is approved."
                : "Your institution is not approved to view the audit log."}
            </p>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Return to dashboard
            </Link>
          </CardContent>
        </Card>
      </DashboardShell>
    );
  }

  const resolvedSearchParams = await searchParams;
  const page = parsePageNumber(extractPageParam(resolvedSearchParams.page));
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const {
    data: auditRows,
    count,
    error: auditError,
  } = await supabase
    .from("audit_log")
    .select(
      "id, action, details, created_at, certificates(certificate_code, recipient_name)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to)
    .returns<AuditLogRow[]>();

  const rows = auditRows ?? [];
  const totalCount = count ?? 0;
  const startRow = rows.length > 0 ? from + 1 : 0;
  const endRow = from + rows.length;
  const hasPrevious = page > 1;
  const hasNext = from + rows.length < totalCount;

  return (
    <DashboardShell institutionName={institution.name} isApproved>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Audit Log
        </h1>
        <Link
          href="/dashboard"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className: "border-slate-200",
          })}
        >
          Back to dashboard
        </Link>
      </div>

      <Card className="border-slate-200 bg-white">
        <CardHeader>
          <CardTitle>{institution.name}</CardTitle>
          <CardDescription>
            Chronological log of institution and certificate activity.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {auditError || count === null ? (
            <p role="alert" className="text-sm text-destructive">
              Could not load the audit log. Please try refreshing the page.
            </p>
          ) : totalCount === 0 ? (
            <p className="text-sm text-muted-foreground">No activity yet</p>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-muted-foreground">
                No activity found on this page.
              </p>
              <Link
                href={buildAuditHref(1)}
                className={buttonVariants({ variant: "outline" })}
              >
                Go to page 1
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <Table>
                  <TableHeader className="bg-slate-50/70">
                    <TableRow className="border-slate-200">
                      <TableHead className="px-4 py-3">Date &amp; time</TableHead>
                      <TableHead className="px-4 py-3">Action</TableHead>
                      <TableHead className="px-4 py-3">Certificate ID</TableHead>
                      <TableHead className="px-4 py-3">Recipient</TableHead>
                      <TableHead className="px-4 py-3">Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((entry) => {
                      const cert = extractRelatedCertificate(entry.certificates);
                      const reason = extractRevokeReason(
                        entry.action,
                        entry.details
                      );

                      return (
                        <TableRow key={entry.id} className="border-slate-200">
                          <TableCell className="px-4 py-3">
                            {formatIndianDateTime(entry.created_at)}
                          </TableCell>
                          <TableCell className="px-4 py-3 font-medium">
                            {formatActionLabel(entry.action)}
                          </TableCell>
                          <TableCell className="px-4 py-3 font-mono">
                            {cert?.certificate_code ?? "—"}
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            {cert?.recipient_name ?? "—"}
                          </TableCell>
                          <TableCell className="px-4 py-3 whitespace-normal">
                            {reason ?? "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <p className="text-sm text-muted-foreground">
                  Showing {startRow} to {endRow} of {totalCount}
                </p>
                <div className="flex items-center gap-2">
                  {hasPrevious ? (
                    <Link
                      href={buildAuditHref(page - 1)}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      Previous
                    </Link>
                  ) : null}
                  {hasNext ? (
                    <Link
                      href={buildAuditHref(page + 1)}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      Next
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
