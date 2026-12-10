import { ShieldCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50/40 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900">
            <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
            <span>Veridoc Admin</span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Institution Approvals
        </h1>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle>Institutions</CardTitle>
            <CardDescription>Loading institutions...</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
            <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
            <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
