import type { ReactNode } from "react";
import { DashboardNav } from "./dashboard-nav";

type DashboardShellProps = {
  institutionName?: string;
  isApproved?: boolean;
  children: ReactNode;
};

export function DashboardShell({
  institutionName,
  isApproved = false,
  children,
}: DashboardShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50/40 text-slate-900">
      <DashboardNav
        institutionName={institutionName}
        isApproved={isApproved}
      />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
