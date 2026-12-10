"use client";

import { useRef, useState, type ChangeEvent } from "react";
import JSZip from "jszip";
import Papa from "papaparse";
import {
  MAX_CSV_FILE_SIZE_BYTES,
  REQUIRED_CSV_HEADERS,
  validateCsvRows,
  type CsvRowError,
  type ValidatedCertificateRow,
} from "@/lib/csv/validate";
import { createClient } from "@/lib/supabase/client";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  issueCertificates,
  type IssuedCertificateRecord,
} from "./actions";

const MAX_DISPLAYED_ROW_ERRORS = 50;
const PREVIEW_ROW_COUNT = 5;
const DOWNLOAD_BATCH_SIZE = 10;

type UploaderState =
  | { status: "empty" }
  | { status: "loading"; fileName: string }
  | {
      status: "error";
      fileName: string;
      message: string | null;
      rowErrors: CsvRowError[];
    }
  | {
      status: "success";
      fileName: string;
      rows: ValidatedCertificateRow[];
    }
  | {
      status: "issued";
      certificates: IssuedCertificateRecord[];
    };

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function CsvUploader({ institutionName }: { institutionName: string }) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [state, setState] = useState<UploaderState>({ status: "empty" });
  const [isIssuing, setIsIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [issueRowErrors, setIssueRowErrors] = useState<string[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  function handleReset() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setIssueError(null);
    setIssueRowErrors([]);
    setDownloadError(null);
    setDownloadingId(null);
    setIsZipping(false);
    setState({ status: "empty" });
  }

  function handleDownloadTemplate() {
    const csvContent = `${REQUIRED_CSV_HEADERS.join(",")}\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    triggerBlobDownload(blob, "veridoc-certificates-template.csv");
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setIssueError(null);
    setIssueRowErrors([]);
    setDownloadError(null);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setState({
        status: "error",
        fileName: file.name,
        message: "Wrong file type. Please choose a .csv file.",
        rowErrors: [],
      });
      return;
    }

    if (file.size === 0) {
      setState({
        status: "error",
        fileName: file.name,
        message: "The selected CSV file is empty.",
        rowErrors: [],
      });
      return;
    }

    if (file.size > MAX_CSV_FILE_SIZE_BYTES) {
      setState({
        status: "error",
        fileName: file.name,
        message: "File is too large. Maximum allowed size is 1 MB.",
        rowErrors: [],
      });
      return;
    }

    setState({ status: "loading", fileName: file.name });

    try {
      const content = await file.text();
      if (content.includes("\u0000")) {
        setState({
          status: "error",
          fileName: file.name,
          message: "The file could not be read as a valid CSV text file.",
          rowErrors: [],
        });
        return;
      }

      const parsed = Papa.parse<string[]>(content, {
        header: false,
        skipEmptyLines: false,
      });

      const quoteError = parsed.errors.find((err) => err.type === "Quotes");
      if (quoteError) {
        const lineNumber =
          quoteError.row !== undefined ? quoteError.row + 1 : 1;
        setState({
          status: "error",
          fileName: file.name,
          message: `Unreadable CSV at row ${lineNumber}: ${quoteError.message}`,
          rowErrors: [],
        });
        return;
      }

      const validation = validateCsvRows(parsed.data);
      if (!validation.ok) {
        setState({
          status: "error",
          fileName: file.name,
          message: validation.fileError,
          rowErrors: validation.rowErrors,
        });
        return;
      }

      setState({
        status: "success",
        fileName: file.name,
        rows: validation.rows,
      });
    } catch {
      setState({
        status: "error",
        fileName: file.name,
        message: "Could not read the selected file. Please try again.",
        rowErrors: [],
      });
    }
  }

  async function handleIssueCertificates() {
    if (state.status !== "success" || isIssuing) {
      return;
    }

    setIsIssuing(true);
    setIssueError(null);
    setIssueRowErrors([]);

    try {
      const result = await issueCertificates(state.rows);
      if (!result.ok) {
        setIssueError(result.error);
        setIssueRowErrors(result.rowErrors ?? []);
        setIsIssuing(false);
        return;
      }

      setIsIssuing(false);
      setState({
        status: "issued",
        certificates: result.certificates,
      });
    } catch {
      setIssueError("Failed to issue certificates. Please try again.");
      setIsIssuing(false);
    }
  }

  async function handleDownloadSinglePdf(cert: IssuedCertificateRecord) {
    if (downloadingId !== null || isZipping) {
      return;
    }

    setDownloadError(null);
    setDownloadingId(cert.id);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.storage
        .from("certificate-pdfs")
        .download(`${cert.institution_id}/${cert.certificate_code}.pdf`);

      if (error || !data) {
        setDownloadError(
          error?.message ||
            `Failed to download PDF for ${cert.certificate_code}.`
        );
        setDownloadingId(null);
        return;
      }

      triggerBlobDownload(data, `${cert.certificate_code}.pdf`);
      setDownloadingId(null);
    } catch {
      setDownloadError(`Network error downloading ${cert.certificate_code}.`);
      setDownloadingId(null);
    }
  }

  async function handleDownloadAllZip(certificates: IssuedCertificateRecord[]) {
    if (isZipping || downloadingId !== null) {
      return;
    }

    setDownloadError(null);
    setIsZipping(true);

    try {
      const supabase = createClient();
      const zip = new JSZip();

      for (let i = 0; i < certificates.length; i += DOWNLOAD_BATCH_SIZE) {
        const batch = certificates.slice(i, i + DOWNLOAD_BATCH_SIZE);
        const results = await Promise.all(
          batch.map(async (cert) => {
            const { data, error } = await supabase.storage
              .from("certificate-pdfs")
              .download(`${cert.institution_id}/${cert.certificate_code}.pdf`);
            return { cert, data, error };
          })
        );

        const failed = results.find((item) => item.error || !item.data);
        if (failed) {
          setDownloadError(
            failed.error?.message ||
              `Failed to download ${failed.cert.certificate_code}.pdf for ZIP.`
          );
          setIsZipping(false);
          return;
        }

        for (const item of results) {
          if (item.data) {
            zip.file(`${item.cert.certificate_code}.pdf`, item.data);
          }
        }
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      triggerBlobDownload(zipBlob, "veridoc-certificates.zip");
      setIsZipping(false);
    } catch {
      setDownloadError("Failed to generate ZIP archive. Please try again.");
      setIsZipping(false);
    }
  }

  if (state.status === "issued") {
    const count = state.certificates.length;
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <CardTitle>
                <h2>
                  {count} {count === 1 ? "certificate" : "certificates"} issued
                </h2>
              </CardTitle>
              <CardDescription>{institutionName}</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={isZipping || downloadingId !== null}
                onClick={() => handleDownloadAllZip(state.certificates)}
              >
                {isZipping ? "Preparing ZIP..." : "Download all as ZIP"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isZipping || downloadingId !== null}
                onClick={handleReset}
              >
                Start a new upload
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {downloadError ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
            >
              {downloadError}
            </p>
          ) : null}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Certificate ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Roll number</TableHead>
                <TableHead>Course title</TableHead>
                <TableHead className="text-right">PDF</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.certificates.map((cert) => (
                <TableRow key={cert.id}>
                  <TableCell className="font-mono font-medium">
                    {cert.certificate_code}
                  </TableCell>
                  <TableCell>{cert.recipient_name}</TableCell>
                  <TableCell className="font-mono">
                    {cert.recipient_ref}
                  </TableCell>
                  <TableCell>{cert.title}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={downloadingId !== null || isZipping}
                      onClick={() => handleDownloadSinglePdf(cert)}
                    >
                      {downloadingId === cert.id
                        ? "Downloading..."
                        : "Download PDF"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle>Upload Certificate CSV</CardTitle>
            <CardDescription>{institutionName}</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isIssuing}
            onClick={handleDownloadTemplate}
          >
            Download CSV template
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Label htmlFor="csvFile">
            CSV file (.csv, max 1 MB, up to 200 rows)
          </Label>
          <Input
            ref={fileInputRef}
            id="csvFile"
            type="file"
            accept=".csv,text/csv"
            disabled={state.status === "loading" || isIssuing}
            onChange={handleFileChange}
          />
        </div>

        {state.status === "empty" ? (
          <div className="rounded-md border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Required CSV columns</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <span className="font-mono text-foreground">name</span>: 2 to 150
                characters (English / Latin-1)
              </li>
              <li>
                <span className="font-mono text-foreground">roll_number</span>:
                1 to 50 characters (English / Latin-1)
              </li>
              <li>
                <span className="font-mono text-foreground">course_title</span>:
                2 to 200 characters (English / Latin-1)
              </li>
              <li>
                <span className="font-mono text-foreground">issue_date</span>:
                real calendar date in{" "}
                <span className="font-mono text-foreground">YYYY-MM-DD</span>{" "}
                format (for example{" "}
                <span className="font-mono text-foreground">2026-12-10</span>),
                not in the future
              </li>
            </ul>
          </div>
        ) : null}

        {state.status === "loading" ? (
          <p role="status" className="text-sm text-muted-foreground">
            Reading and validating {state.fileName}...
          </p>
        ) : null}

        {state.status === "error" ? (
          <div className="flex flex-col gap-4">
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <p className="font-medium">
                {state.message
                  ? state.message
                  : `Found ${state.rowErrors.length} validation error${
                      state.rowErrors.length === 1 ? "" : "s"
                    } in ${state.fileName}.`}
              </p>
            </div>

            {state.rowErrors.length > 0 ? (
              <div className="flex flex-col gap-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Column</TableHead>
                      <TableHead>Error</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.rowErrors
                      .slice(0, MAX_DISPLAYED_ROW_ERRORS)
                      .map((err, index) => (
                        <TableRow key={`${err.row}-${err.column}-${index}`}>
                          <TableCell className="font-mono">
                            Row {err.row}
                          </TableCell>
                          <TableCell className="font-mono">
                            {err.column}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            Row {err.row}, {err.column}: {err.message}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>

                {state.rowErrors.length > MAX_DISPLAYED_ROW_ERRORS ? (
                  <p className="text-sm text-muted-foreground">
                    Showing first {MAX_DISPLAYED_ROW_ERRORS} errors.{" "}
                    {state.rowErrors.length - MAX_DISPLAYED_ROW_ERRORS} more{" "}
                    {state.rowErrors.length - MAX_DISPLAYED_ROW_ERRORS === 1
                      ? "error"
                      : "errors"}{" "}
                    not shown.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <Button type="button" variant="outline" onClick={handleReset}>
                Choose a different file
              </Button>
            </div>
          </div>
        ) : null}

        {state.status === "success" ? (
          <div className="flex flex-col gap-4">
            <p
              role="status"
              className="rounded-md border border-border bg-muted px-3 py-2 text-sm font-medium text-foreground"
            >
              {state.rows.length}{" "}
              {state.rows.length === 1
                ? "certificate is ready to be issued"
                : "certificates are ready to be issued"}
            </p>

            {issueError ? (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <p className="font-medium">{issueError}</p>
                {issueRowErrors.length > 0 ? (
                  <ul className="list-disc space-y-1 pl-5">
                    {issueRowErrors
                      .slice(0, MAX_DISPLAYED_ROW_ERRORS)
                      .map((err, index) => (
                        <li key={`${err}-${index}`}>{err}</li>
                      ))}
                  </ul>
                ) : null}
                {issueRowErrors.length > MAX_DISPLAYED_ROW_ERRORS ? (
                  <p>
                    Showing first {MAX_DISPLAYED_ROW_ERRORS} errors.{" "}
                    {issueRowErrors.length - MAX_DISPLAYED_ROW_ERRORS} more
                    not shown.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-muted-foreground">
                Preview (first {Math.min(PREVIEW_ROW_COUNT, state.rows.length)}{" "}
                of {state.rows.length})
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Row</TableHead>
                    <TableHead>name</TableHead>
                    <TableHead>roll_number</TableHead>
                    <TableHead>course_title</TableHead>
                    <TableHead>issue_date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.rows.slice(0, PREVIEW_ROW_COUNT).map((row) => (
                    <TableRow key={row.rowNumber}>
                      <TableCell className="font-mono">
                        {row.rowNumber}
                      </TableCell>
                      <TableCell>{row.name}</TableCell>
                      <TableCell className="font-mono">
                        {row.roll_number}
                      </TableCell>
                      <TableCell>{row.course_title}</TableCell>
                      <TableCell className="font-mono">
                        {row.issue_date}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                disabled={isIssuing}
                onClick={handleIssueCertificates}
              >
                {isIssuing
                  ? "Issuing certificates..."
                  : `Issue ${state.rows.length} ${
                      state.rows.length === 1 ? "certificate" : "certificates"
                    }`}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isIssuing}
                onClick={handleReset}
              >
                Choose a different file
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
