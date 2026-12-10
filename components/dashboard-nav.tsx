"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShieldCheck, X } from "lucide-react";
import { SignOutButton } from "@/app/dashboard/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type DashboardNavProps = {
  institutionName?: string;
  isApproved?: boolean;
};

const APPROVED_NAV_LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/issue", label: "Issue Certificates" },
  { href: "/dashboard/certificates", label: "Certificates" },
  { href: "/dashboard/audit", label: "Audit Log" },
] as const;

export function DashboardNav({
  institutionName,
  isApproved = false,
}: DashboardNavProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight text-slate-900"
          >
            <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
            <span>Veridoc</span>
          </Link>
          {institutionName ? (
            <Badge
              variant="outline"
              className="max-w-44 truncate border-slate-200 bg-slate-50 text-slate-700 sm:max-w-56"
            >
              {institutionName}
            </Badge>
          ) : null}
        </div>

        <nav
          aria-label="Dashboard"
          className="hidden items-center gap-1 lg:flex"
        >
          {isApproved
            ? APPROVED_NAV_LINKS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })
            : null}
          <Link
            href="/verify"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            Public Verify
          </Link>
          <div className="ml-2">
            <SignOutButton />
          </div>
        </nav>

        <button
          type="button"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      {mobileOpen ? (
        <nav
          aria-label="Mobile dashboard"
          className="flex flex-col gap-2 border-t border-slate-200 bg-white px-4 py-4 lg:hidden"
        >
          {isApproved
            ? APPROVED_NAV_LINKS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-slate-900 text-white"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })
            : null}
          <Link
            href="/verify"
            onClick={() => setMobileOpen(false)}
            className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            Public Verify
          </Link>
          <div className="flex justify-start pt-2">
            <SignOutButton />
          </div>
        </nav>
      ) : null}
    </header>
  );
}
