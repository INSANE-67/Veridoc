import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { SignOutButton } from "@/app/dashboard/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import {
  InstitutionsList,
  type InstitutionItem,
} from "./institutions-list";

export const instant = false;

type AdminRow = {
  user_id: string;
};

function AdminTopBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/admin"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900"
        >
          <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
          <span>Veridoc Admin</span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/verify"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            Public Verify
          </Link>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}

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
      <div className="flex min-h-screen flex-col bg-slate-50/40 text-slate-900">
        <AdminTopBar />
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Institution Approvals
          </h1>

          <Card className="border-slate-200 bg-white">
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
      </div>
    );
  }

  if (!adminRow) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50/40 text-slate-900">
        <AdminTopBar />
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Admin
          </h1>

          <Card className="border-slate-200 bg-white">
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
      </div>
    );
  }

  const { data: institutions, error: institutionsError } = await supabase
    .from("institutions")
    .select("id, name, contact_email, status, created_at")
    .order("created_at", { ascending: false })
    .returns<InstitutionItem[]>();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50/40 text-slate-900">
      <AdminTopBar />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Institution Approvals
        </h1>

        {institutionsError ? (
          <Card className="border-slate-200 bg-white">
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
    </div>
  );
}
