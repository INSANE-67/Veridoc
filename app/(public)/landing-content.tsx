"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Ban,
  EyeOff,
  FileSpreadsheet,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const HOW_IT_WORKS_STEPS = [
  {
    step: "1. Upload Recipient CSV",
    description:
      "Prepare a spreadsheet of recipient names, roll numbers, course titles, and issue dates. Veridoc validates every row before issuing.",
    icon: FileSpreadsheet,
  },
  {
    step: "2. Cryptographic Hash & QR Stamp",
    description:
      "Each certificate PDF is generated with a unique ID and embedded QR code, then fingerprinted with a SHA-256 hash stored on the ledger.",
    icon: QrCode,
  },
  {
    step: "3. Instant Public Verification",
    description:
      "Anyone can verify a certificate in seconds by entering its ID, scanning its QR code, or uploading the PDF file.",
    icon: ShieldCheck,
  },
] as const;

const TRUST_HIGHLIGHTS = [
  {
    title: "SHA-256 Tamper Detection",
    description:
      "Every issued PDF is matched against its exact cryptographic SHA-256 fingerprint. Any alteration to an authentic certificate is flagged immediately.",
    icon: Lock,
  },
  {
    title: "Instant Revocation Status",
    description:
      "Approved institutions can revoke compromised or cancelled certificates at any time, immediately updating every public verification check.",
    icon: Ban,
  },
  {
    title: "Zero-Storage File Privacy",
    description:
      "Uploaded PDFs are verified strictly in memory by computing their hash and inspecting embedded IDs, and are never stored on the server.",
    icon: EyeOff,
  },
] as const;

export function LandingContent() {
  return (
    <main className="flex-1 bg-white text-slate-900">
      <section className="border-b border-slate-200 bg-gradient-to-b from-slate-50/70 to-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="mx-auto flex max-w-3xl flex-col items-center text-center"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-800">
              <ShieldCheck className="size-3.5 text-emerald-600" />
              Cryptographic Certificate Verification
            </span>

            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
              Tamper-proof academic and training certificates
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Issue official PDF certificates anchored by SHA-256 cryptographic
              fingerprinting and QR verification links, enabling employers and
              institutions to confirm authenticity and revocation status
              instantly.
            </p>

            <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/verify"
                className={buttonVariants({
                  size: "lg",
                  className: "w-full gap-2 px-6 sm:w-auto",
                })}
              >
                <span>Verify a Certificate</span>
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/signup"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className:
                    "w-full border-slate-200 bg-white px-6 text-slate-900 hover:bg-slate-50 sm:w-auto",
                })}
              >
                Register your Institution
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="mx-auto max-w-2xl text-center"
        >
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            How it works
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            From batch CSV upload to public cryptographic verification in three
            steps.
          </p>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.35,
                  delay: index * 0.08,
                  ease: "easeOut",
                }}
              >
                <Card className="h-full border-slate-200 bg-white shadow-xs">
                  <CardHeader className="gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900">
                      <Icon className="size-5" />
                    </div>
                    <CardTitle className="text-base font-semibold text-slate-900">
                      {item.step}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-slate-200 bg-slate-50/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="mx-auto max-w-2xl text-center"
          >
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Security &amp; Trust
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Built for verifiable authenticity, instant revocation, and
              privacy-preserving document checks.
            </p>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {TRUST_HIGHLIGHTS.map((item, index) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.35,
                    delay: index * 0.08,
                    ease: "easeOut",
                  }}
                >
                  <Card className="h-full border-slate-200 bg-white shadow-xs">
                    <CardHeader className="gap-3">
                      <div className="flex size-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                        <Icon className="size-5" />
                      </div>
                      <CardTitle className="text-base font-semibold text-slate-900">
                        {item.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
