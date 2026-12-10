import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  FolderSearch,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

type InstitutionRow = {
  id: string;
  name: string;
  status: string;
};

function getStatusMessage(status: string): {
  title: string;
  description: string;
  isError: boolean;
} {
  if (status === "pending") {
    return {
      title: "Pending Review",
      description:
        "Your institution registration is under review. Certificates cannot be issued until your institution is approved.",
      isError: false,
    };
  }

  if (status === "rejected") {
    return {
      title: "Registration Rejected",
      description: "Your institution registration was rejected.",
      isError: true,
    };
  }

  if (status === "approved") {
    return {
      title: "Approved",
      description: "Your institution is approved to issue and manage certificates.",
      isError: false,
    };
  }

  return {
    title: "Unknown Status",
    description: "Unable to determine your institution status.",
    isError: true,
  };
}

export default async function DashboardPage() {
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
    .maybeSingle<{ user_id: string }>();

  if (adminRow) {
    redirect("/admin");
  }

  const { data: institution, error: institutionError } = await supabase
    .from("institutions")
    .select("id, name, status")
    .eq("user_id", user.id)
    .maybeSingle<InstitutionRow>();

  const isApproved = institution?.status === "approved";

  if (institutionError || !institution) {
    return (
      <DashboardShell>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
        </div>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle>Institution Profile Unavailable</CardTitle>
            <CardDescription>
              Unable to load your institution record.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p role="alert" className="text-sm text-destructive">
              {institutionError
                ? institutionError.message ||
                  "Failed to load your institution profile. Please refresh the page."
                : "No institution record was found for this account."}
            </p>
          </CardContent>
        </Card>
      </DashboardShell>
    );
  }

  if (!isApproved) {
    const statusInfo = getStatusMessage(institution.status);
    return (
      <DashboardShell institutionName={institution.name} isApproved={false}>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
        </div>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {institution.status === "pending" ? (
                <Clock className="size-5 text-amber-600" />
              ) : (
                <ShieldAlert className="size-5 text-destructive" />
              )}
              <span>{institution.name}</span>
            </CardTitle>
            <CardDescription>Status: {statusInfo.title}</CardDescription>
          </CardHeader>
          <CardContent>
            <p
              className={
                statusInfo.isError
                  ? "text-sm font-medium text-destructive"
                  : "text-sm text-slate-600"
              }
            >
              {statusInfo.description}
            </p>
          </CardContent>
        </Card>
      </DashboardShell>
    );
  }

  const [
    { count: totalCount, error: totalError },
    { count: validCount, error: validError },
    { count: revokedCount, error: revokedError },
  ] = await Promise.all([
    supabase
      .from("certificates")
      .select("*", { count: "exact", head: true })
      .eq("institution_id", institution.id),
    supabase
      .from("certificates")
      .select("*", { count: "exact", head: true })
      .eq("institution_id", institution.id)
      .eq("status", "valid"),
    supabase
      .from("certificates")
      .select("*", { count: "exact", head: true })
      .eq("institution_id", institution.id)
      .eq("status", "revoked"),
  ]);

  const countsFailed =
    Boolean(totalError || validError || revokedError) ||
    totalCount === null ||
    validCount === null ||
    revokedCount === null;

  return (
    <DashboardShell institutionName={institution.name} isApproved>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Institution Overview
        </h1>
        <p className="text-sm text-slate-600">
          {institution.name} — Approved institution workspace
        </p>
      </div>

      {countsFailed ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-destructive">
              Summary Unavailable
            </CardTitle>
            <CardDescription>
              Unable to load certificate counts right now.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p role="alert" className="text-sm text-destructive">
              Could not retrieve certificate summary statistics. Please refresh
              the page.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Total Issued
              </CardTitle>
              <FileText className="size-4 text-slate-500" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight text-slate-900">
                {totalCount}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Active / Valid
              </CardTitle>
              <CheckCircle2 className="size-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight text-emerald-700">
                {validCount}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Revoked
              </CardTitle>
              <XCircle className="size-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight text-red-700">
                {revokedCount}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileSpreadsheet className="size-5 text-slate-800" />
              <span>Issue New Certificates</span>
            </CardTitle>
            <CardDescription>
              Upload a validated CSV batch to stamp QR-verified PDFs and record
              SHA-256 hashes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/dashboard/issue"
              className={buttonVariants({ className: "gap-2" })}
            >
              <span>Issue New Certificates</span>
              <ArrowRight className="size-4" />
            </Link>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderSearch className="size-5 text-slate-800" />
              <span>Manage &amp; Download</span>
            </CardTitle>
            <CardDescription>
              Search issued certificates, download original PDFs, or revoke
              compromised records.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/dashboard/certificates"
              className={buttonVariants({
                variant: "outline",
                className: "gap-2 border-slate-200",
              })}
            >
              <span>Manage &amp; Download</span>
              <ArrowRight className="size-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
