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
import { createClient } from "@/lib/supabase/server";
import { CsvUploader } from "./csv-uploader";

export const instant = false;
export const maxDuration = 60;

type AdminRow = {
  user_id: string;
};

type InstitutionRow = {
  name: string;
  status: string;
};

export default async function IssueCertificatesPage() {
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
    .select("name, status")
    .eq("user_id", user.id)
    .maybeSingle<InstitutionRow>();

  const isApproved = institution?.status === "approved";

  return (
    <DashboardShell
      institutionName={institution?.name}
      isApproved={isApproved}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Upload Certificate CSV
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

      {institutionError || !institution ? (
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle>Institution Profile Unavailable</CardTitle>
            <CardDescription>
              Unable to load your institution record.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p role="alert" className="text-sm text-destructive">
              {institutionError
                ? institutionError.message ||
                  "Failed to load your institution profile. Please try again."
                : "No institution record was found for this account."}
            </p>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Return to dashboard
            </Link>
          </CardContent>
        </Card>
      ) : !isApproved ? (
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle>{institution.name}</CardTitle>
            <CardDescription>Approval required</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p className="text-sm text-slate-600">
              {institution.status === "pending"
                ? "Your institution registration is under review. You cannot upload certificate CSVs until your institution is approved."
                : "Your institution is not approved to upload certificate CSVs."}
            </p>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Return to dashboard
            </Link>
          </CardContent>
        </Card>
      ) : (
        <CsvUploader institutionName={institution.name} />
      )}
    </DashboardShell>
  );
}
