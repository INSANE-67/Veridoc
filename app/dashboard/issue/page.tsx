import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/app/dashboard/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Back to dashboard
          </Link>
          <h1 className="text-2xl font-semibold">Upload Certificate CSV</h1>
        </div>
        <SignOutButton />
      </div>

      {institutionError || !institution ? (
        <Card>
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
      ) : institution.status !== "approved" ? (
        <Card>
          <CardHeader>
            <CardTitle>{institution.name}</CardTitle>
            <CardDescription>Approval required</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p className="text-sm text-muted-foreground">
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
    </main>
  );
}
