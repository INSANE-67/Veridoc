import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SignOutButton } from "./sign-out-button";

export const instant = false;

type InstitutionRow = {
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
      description: "Your institution is approved.",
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
    .select("name, status")
    .eq("user_id", user.id)
    .maybeSingle<InstitutionRow>();

  const statusInfo =
    institution && !institutionError
      ? getStatusMessage(institution.status)
      : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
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
          <CardContent>
            <p role="alert" className="text-sm text-destructive">
              {institutionError
                ? institutionError.message ||
                  "Failed to load your institution profile. Please refresh the page."
                : "No institution record was found for this account."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{institution.name}</CardTitle>
            <CardDescription>
              Status: {statusInfo?.title}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p
              className={
                statusInfo?.isError
                  ? "text-sm font-medium text-destructive"
                  : "text-sm text-muted-foreground"
              }
            >
              {statusInfo?.description}
            </p>
            {institution.status === "approved" ? (
              <div className="flex flex-wrap gap-3">
                <Link href="/dashboard/issue" className={buttonVariants()}>
                  Upload certificate CSV
                </Link>
                <Link
                  href="/dashboard/certificates"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Certificates
                </Link>
                <Link
                  href="/dashboard/audit"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Audit log
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
