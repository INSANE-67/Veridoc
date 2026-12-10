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
import {
  InstitutionsList,
  type InstitutionItem,
} from "./institutions-list";

export const instant = false;

type AdminRow = {
  user_id: string;
};

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle<AdminRow>();

  if (adminError) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Admin</h1>
          <SignOutButton />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Access Check Failed</CardTitle>
            <CardDescription>
              Unable to verify administrator access.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p role="alert" className="text-sm text-destructive">
              {adminError.message ||
                "Failed to verify admin permissions. Please try again."}
            </p>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Go to dashboard
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!adminRow) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Admin</h1>
          <SignOutButton />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>
              Administrator privileges are required.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            <p role="alert" className="text-sm font-medium text-destructive">
              You are not authorised to view this page
            </p>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Go to dashboard
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const { data: institutions, error: institutionsError } = await supabase
    .from("institutions")
    .select("id, name, contact_email, status, created_at")
    .order("created_at", { ascending: false })
    .returns<InstitutionItem[]>();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Admin</h1>
        <SignOutButton />
      </div>

      {institutionsError ? (
        <Card>
          <CardHeader>
            <CardTitle>Institutions</CardTitle>
            <CardDescription>
              Unable to load institution registrations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p role="alert" className="text-sm text-destructive">
              {institutionsError.message ||
                "Failed to load institutions. Please refresh the page."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <InstitutionsList institutions={institutions ?? []} />
      )}
    </main>
  );
}
