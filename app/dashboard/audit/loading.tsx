import { DashboardShell } from "@/components/dashboard-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AuditLoading() {
  return (
    <DashboardShell>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Audit Log
        </h1>
      </div>

      <Card className="border-slate-200 bg-white">
        <CardHeader>
          <CardTitle>Activity History</CardTitle>
          <CardDescription>Loading audit log...</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
