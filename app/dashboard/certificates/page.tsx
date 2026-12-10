import Link from "next/link";
import { redirect } from "next/navigation";
import { formatIssueDate } from "@/app/(public)/verify/verification-result-cards";
import { SignOutButton } from "@/app/dashboard/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import { DownloadPdfButton } from "./download-pdf-button";

export const instant = false;

const PAGE_SIZE = 20;

type CertificatesPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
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

type CertificateListItem = {
  id: string;
  certificate_code: string;
  recipient_name: string;
  recipient_ref: string;
  title: string;
  issue_date: string;
  status: string;
  created_at: string;
};

type StatusFilter = "all" | "valid" | "revoked";

function extractQueryParam(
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

function sanitizeSearchQuery(raw: string): string {
  return raw
    .trim()
    .slice(0, 100)
    .replace(/[,()%_*\\"']/g, "")
    .trim();
}

function parseStatusFilter(raw: string): StatusFilter {
  if (raw === "valid" || raw === "revoked") {
    return raw;
  }
  return "all";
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

function buildCertificatesHref({
  q,
  status,
  page,
}: {
  q: string;
  status: StatusFilter;
  page: number;
}): string {
  const params = new URLSearchParams();
  if (q) {
    params.set("q", q);
  }
  if (status !== "all") {
    params.set("status", status);
  }
  if (page > 1) {
    params.set("page", String(page));
  }
  const qs = params.toString();
  return qs ? `/dashboard/certificates?${qs}` : "/dashboard/certificates";
}

export default async function CertificatesPage({
  searchParams,
}: CertificatesPageProps) {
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
      <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Back to dashboard
            </Link>
            <h1 className="text-2xl font-semibold">Certificates</h1>
          </div>
          <SignOutButton />
        </div>

        <Card>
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
      </main>
    );
  }

  if (institution.status !== "approved") {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Back to dashboard
            </Link>
            <h1 className="text-2xl font-semibold">Certificates</h1>
          </div>
          <SignOutButton />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{institution.name}</CardTitle>
            <CardDescription>Approval required</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p className="text-sm text-muted-foreground">
              {institution.status === "pending"
                ? "Your institution registration is under review. Certificates are unavailable until your institution is approved."
                : "Your institution is not approved to view or issue certificates."}
            </p>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Return to dashboard
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const resolvedSearchParams = await searchParams;
  const sanitizedQ = sanitizeSearchQuery(
    extractQueryParam(resolvedSearchParams.q)
  );
  const statusFilter = parseStatusFilter(
    extractQueryParam(resolvedSearchParams.status)
  );
  const page = parsePageNumber(extractQueryParam(resolvedSearchParams.page));

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("certificates")
    .select(
      "id, certificate_code, recipient_name, recipient_ref, title, issue_date, status, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: true });

  if (statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  if (sanitizedQ.length > 0) {
    query = query.or(
      `certificate_code.ilike.%${sanitizedQ}%,recipient_name.ilike.%${sanitizedQ}%,recipient_ref.ilike.%${sanitizedQ}%,title.ilike.%${sanitizedQ}%`
    );
  }

  const {
    data: certificates,
    count,
    error: certificatesError,
  } = await query.range(from, to).returns<CertificateListItem[]>();

  const hasActiveFilter = sanitizedQ.length > 0 || statusFilter !== "all";
  const rows = certificates ?? [];
  const totalCount = count ?? 0;
  const startRow = rows.length > 0 ? from + 1 : 0;
  const endRow = from + rows.length;
  const hasPrevious = page > 1;
  const hasNext = from + rows.length < totalCount;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Back to dashboard
          </Link>
          <h1 className="text-2xl font-semibold">Certificates</h1>
        </div>
        <SignOutButton />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{institution.name}</CardTitle>
          <CardDescription>
            Search and download issued certificates.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <form
            action="/dashboard/certificates"
            method="get"
            className="flex flex-wrap items-end gap-3"
          >
            <div className="flex min-w-56 flex-1 flex-col gap-1.5">
              <Label htmlFor="q">Search</Label>
              <Input
                id="q"
                name="q"
                type="text"
                placeholder="Certificate ID, name, roll number, or course"
                defaultValue={sanitizedQ}
                maxLength={100}
              />
            </div>

            <div className="flex w-40 flex-col gap-1.5">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                name="status"
                defaultValue={statusFilter}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              >
                <option value="all">All</option>
                <option value="valid">Valid</option>
                <option value="revoked">Revoked</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button type="submit">Search</Button>
              {hasActiveFilter ? (
                <Link
                  href="/dashboard/certificates"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Clear
                </Link>
              ) : null}
            </div>
          </form>

          {certificatesError || count === null ? (
            <p role="alert" className="text-sm text-destructive">
              Could not load certificates. Please try refreshing the page.
            </p>
          ) : totalCount === 0 && !hasActiveFilter ? (
            <div className="flex flex-col items-start gap-3 rounded-md border border-border bg-muted/40 p-4">
              <p className="text-sm text-muted-foreground">
                No certificates have been issued yet.
              </p>
              <Link href="/dashboard/issue" className={buttonVariants()}>
                Upload certificate CSV
              </Link>
            </div>
          ) : totalCount === 0 && hasActiveFilter ? (
            <div className="flex flex-col items-start gap-3 rounded-md border border-border bg-muted/40 p-4">
              <p className="text-sm text-muted-foreground">
                No certificates matched your search.
              </p>
              <Link
                href="/dashboard/certificates"
                className={buttonVariants({ variant: "outline" })}
              >
                Clear search
              </Link>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-md border border-border bg-muted/40 p-4">
              <p className="text-sm text-muted-foreground">
                No certificates found on this page.
              </p>
              <Link
                href={buildCertificatesHref({
                  q: sanitizedQ,
                  status: statusFilter,
                  page: 1,
                })}
                className={buttonVariants({ variant: "outline" })}
              >
                Go to page 1
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Certificate ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Roll number</TableHead>
                    <TableHead>Course title</TableHead>
                    <TableHead>Issue date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">PDF</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((cert) => (
                    <TableRow key={cert.id}>
                      <TableCell className="font-mono font-medium">
                        {cert.certificate_code}
                      </TableCell>
                      <TableCell>{cert.recipient_name}</TableCell>
                      <TableCell className="font-mono">
                        {cert.recipient_ref}
                      </TableCell>
                      <TableCell>{cert.title}</TableCell>
                      <TableCell>{formatIssueDate(cert.issue_date)}</TableCell>
                      <TableCell>
                        {cert.status === "valid" ? (
                          <Badge
                            variant="outline"
                            className="border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                          >
                            Valid
                          </Badge>
                        ) : (
                          <Badge variant="destructive">Revoked</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <DownloadPdfButton
                          institutionId={institution.id}
                          certificateCode={cert.certificate_code}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <p className="text-sm text-muted-foreground">
                  Showing {startRow} to {endRow} of {totalCount}
                </p>
                <div className="flex items-center gap-2">
                  {hasPrevious ? (
                    <Link
                      href={buildCertificatesHref({
                        q: sanitizedQ,
                        status: statusFilter,
                        page: page - 1,
                      })}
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
                      href={buildCertificatesHref({
                        q: sanitizedQ,
                        status: statusFilter,
                        page: page + 1,
                      })}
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
    </main>
  );
}
