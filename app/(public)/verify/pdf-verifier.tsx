"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NotFoundCertificateCard,
  RevokedCertificateCard,
  TamperedCertificateCard,
  ValidCertificateCard,
  type PublicCertificateInfo,
} from "./verification-result-cards";

const MAX_VERIFY_PDF_BYTES = 2 * 1024 * 1024;

type PdfVerifyState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "valid"; certificate: PublicCertificateInfo }
  | { status: "revoked"; certificate: PublicCertificateInfo }
  | { status: "tampered"; certificate: PublicCertificateInfo }
  | { status: "not_found" }
  | { status: "error"; message: string };

type VerifyFileApiResponse = {
  status?: string;
  certificate?: PublicCertificateInfo;
  error?: string;
};

export function PdfVerifier() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [state, setState] = useState<PdfVerifyState>({ status: "idle" });

  function handleReset() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setSelectedFile(null);
    setState({ status: "idle" });
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (state.status !== "idle") {
      setState({ status: "idle" });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      setState({
        status: "error",
        message: "Please select a PDF file to verify.",
      });
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".pdf")) {
      setState({
        status: "error",
        message: "This file is not a PDF. Please select a .pdf file.",
      });
      return;
    }

    if (selectedFile.size === 0) {
      setState({
        status: "error",
        message: "The selected file is empty.",
      });
      return;
    }

    if (selectedFile.size > MAX_VERIFY_PDF_BYTES) {
      setState({
        status: "error",
        message: "File is too large. Maximum allowed size is 2 MB.",
      });
      return;
    }

    setState({ status: "loading" });

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/verify-file", {
        method: "POST",
        body: formData,
      });

      let payload: VerifyFileApiResponse | null = null;
      try {
        payload = (await response.json()) as VerifyFileApiResponse;
      } catch {
        payload = null;
      }

      if (!response.ok) {
        setState({
          status: "error",
          message:
            payload?.error ||
            "Could not verify this file. Please try again shortly.",
        });
        return;
      }

      if (payload?.status === "valid" && payload.certificate) {
        setState({ status: "valid", certificate: payload.certificate });
        return;
      }

      if (payload?.status === "revoked" && payload.certificate) {
        setState({ status: "revoked", certificate: payload.certificate });
        return;
      }

      if (payload?.status === "tampered" && payload.certificate) {
        setState({ status: "tampered", certificate: payload.certificate });
        return;
      }

      if (payload?.status === "not_found") {
        setState({ status: "not_found" });
        return;
      }

      setState({
        status: "error",
        message: "Verification is temporarily unavailable. Please try again shortly.",
      });
    } catch {
      setState({
        status: "error",
        message: "Network error while checking the PDF. Please try again.",
      });
    }
  }

  return (
    <section aria-labelledby="verify-pdf-heading" className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id="verify-pdf-heading">Verify a PDF file</h2>
          </CardTitle>
          <CardDescription>
            Upload a certificate PDF to check if it matches an authentic,
            unaltered record. Your PDF is checked immediately and is never
            stored.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pdfFile">Certificate PDF (.pdf, max 2 MB)</Label>
              <Input
                ref={fileInputRef}
                id="pdfFile"
                name="file"
                type="file"
                accept=".pdf,application/pdf"
                disabled={state.status === "loading"}
                onChange={handleFileChange}
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={state.status === "loading"}>
                {state.status === "loading" ? "Checking PDF..." : "Verify PDF"}
              </Button>
              {state.status !== "idle" && state.status !== "loading" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleReset}
                >
                  Check another file
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {state.status === "valid" ? (
        <ValidCertificateCard certificate={state.certificate} />
      ) : null}

      {state.status === "revoked" ? (
        <RevokedCertificateCard certificate={state.certificate} />
      ) : null}

      {state.status === "tampered" ? (
        <TamperedCertificateCard certificate={state.certificate} />
      ) : null}

      {state.status === "not_found" ? (
        <NotFoundCertificateCard
          message="This file does not match any certificate issued through Veridoc"
          suggestion="Check the certificate ID directly or make sure you are uploading the original certificate PDF."
        />
      ) : null}

      {state.status === "error" ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-destructive">
              Could not verify PDF
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
