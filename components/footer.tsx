import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2 font-medium text-slate-900">
          <ShieldCheck className="size-4 shrink-0 text-emerald-600" />
          <span>Veridoc — Cryptographic Certificate Verification</span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
          <Link href="/verify" className="transition-colors hover:text-slate-900">
            Verify a Certificate
          </Link>
          <Link href="/login" className="transition-colors hover:text-slate-900">
            Log in
          </Link>
          <Link href="/signup" className="transition-colors hover:text-slate-900">
            Register Institution
          </Link>
        </nav>
      </div>
    </footer>
  );
}
