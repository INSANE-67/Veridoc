"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, ShieldCheck, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900"
          onClick={() => setMobileOpen(false)}
        >
          <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
          <span>Veridoc</span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-6 sm:flex"
        >
          <Link
            href="/verify"
            className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            Verify a Certificate
          </Link>
          <Link
            href="/login"
            className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            Log in
          </Link>
          <Link href="/signup" className={buttonVariants()}>
            Register Institution
          </Link>
        </nav>

        <button
          type="button"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 sm:hidden"
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      {mobileOpen ? (
        <nav
          aria-label="Mobile"
          className="flex flex-col gap-3 border-t border-slate-200 bg-white px-4 py-4 sm:hidden"
        >
          <Link
            href="/verify"
            onClick={() => setMobileOpen(false)}
            className="text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            Verify a Certificate
          </Link>
          <Link
            href="/login"
            onClick={() => setMobileOpen(false)}
            className="text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            onClick={() => setMobileOpen(false)}
            className={buttonVariants({ className: "w-full justify-center" })}
          >
            Register Institution
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
