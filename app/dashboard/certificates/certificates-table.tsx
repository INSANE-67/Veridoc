"use client";

import { Fragment, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatIssueDate } from "@/app/(public)/verify/verification-result-cards";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { revokeCertificate } from "./actions";
import { DownloadPdfButton } from "./download-pdf-button";

export type CertificateTableItem = {
  id: string;
  certificate_code: string;
  recipient_name: string;
  recipient_ref: string;
  title: string;
  issue_date: string;
  status: string;
  created_at: string;
};

const MAX_REASON_LENGTH = 200;

export function CertificatesTable({
  institutionId,
  certificates,
}: {
  institutionId: string;
  certificates: CertificateTableItem[];
}) {
  const router = useRouter();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function openConfirmation(certificateId: string) {
    if (isRevoking) {
      return;
    }
    setConfirmingId(certificateId);
    setReason("");
    setRevokeError(null);
    setSuccessMessage(null);
  }

  function closeConfirmation() {
    if (isRevoking) {
      return;
    }
    setConfirmingId(null);
    setReason("");
    setRevokeError(null);
  }

  async function handleConfirmRevoke(
    event: FormEvent<HTMLFormElement>,
    cert: CertificateTableItem
  ) {
    event.preventDefault();
    if (isRevoking) {
      return;
    }

    setRevokeError(null);
    setSuccessMessage(null);
    setIsRevoking(true);

    try {
      const result = await revokeCertificate(cert.id, reason);
      if (!result.ok) {
        setRevokeError(result.error);
        setIsRevoking(false);
        return;
      }

      setIsRevoking(false);
      setConfirmingId(null);
      setReason("");
      setSuccessMessage(
        `Certificate ${cert.certificate_code} has been revoked.`
      );
      router.refresh();
    } catch {
      setRevokeError(
        "Could not revoke this certificate. It may already be revoked."
      );
      setIsRevoking(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {successMessage ? (
        <p
          role="status"
          className="rounded-md border border-border bg-muted px-3 py-2 text-sm font-medium text-foreground"
        >
          {successMessage}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader className="bg-slate-50/70">
            <TableRow className="border-slate-200">
              <TableHead className="px-4 py-3">Certificate ID</TableHead>
              <TableHead className="px-4 py-3">Name</TableHead>
              <TableHead className="px-4 py-3">Roll number</TableHead>
              <TableHead className="px-4 py-3">Course title</TableHead>
              <TableHead className="px-4 py-3">Issue date</TableHead>
              <TableHead className="px-4 py-3">Status</TableHead>
              <TableHead className="px-4 py-3 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {certificates.map((cert) => {
              const isConfirming = confirmingId === cert.id;
              return (
                <Fragment key={cert.id}>
                  <TableRow className="border-slate-200">
                    <TableCell className="px-4 py-3 font-mono font-medium">
                      {cert.certificate_code}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      {cert.recipient_name}
                    </TableCell>
                    <TableCell className="px-4 py-3 font-mono">
                      {cert.recipient_ref}
                    </TableCell>
                    <TableCell className="px-4 py-3">{cert.title}</TableCell>
                    <TableCell className="px-4 py-3">
                      {formatIssueDate(cert.issue_date)}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      {cert.status === "valid" ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                        >
                          Valid
                        </Badge>
                      ) : (
                        <Badge variant="destructive">Revoked</Badge>
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
                    <div className="flex items-start justify-end gap-2">
                      <DownloadPdfButton
                        institutionId={institutionId}
                        certificateCode={cert.certificate_code}
                      />
                      {cert.status === "valid" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isRevoking}
                          onClick={() => openConfirmation(cert.id)}
                        >
                          Revoke
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>

                {isConfirming && cert.status === "valid" ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="whitespace-normal bg-muted/40 p-4"
                    >
                      <form
                        onSubmit={(event) => handleConfirmRevoke(event, cert)}
                        className="flex flex-col gap-3"
                      >
                        <p className="text-sm font-medium text-destructive">
                          This cannot be undone. Anyone verifying this
                          certificate will see that it has been revoked.
                        </p>

                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor={`revoke-reason-${cert.id}`}>
                              Reason (optional)
                            </Label>
                            <span className="text-xs text-muted-foreground">
                              {reason.length}/{MAX_REASON_LENGTH}
                            </span>
                          </div>
                          <Input
                            id={`revoke-reason-${cert.id}`}
                            type="text"
                            value={reason}
                            onChange={(e) =>
                              setReason(e.target.value.slice(0, MAX_REASON_LENGTH))
                            }
                            maxLength={MAX_REASON_LENGTH}
                            placeholder="Optional reason for revocation"
                            disabled={isRevoking}
                          />
                        </div>

                        {revokeError ? (
                          <p
                            role="alert"
                            className="text-sm font-medium text-destructive"
                          >
                            {revokeError}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            variant="destructive"
                            disabled={isRevoking}
                          >
                            {isRevoking ? "Revoking..." : "Confirm revoke"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isRevoking}
                            onClick={closeConfirmation}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    </TableCell>
                  </TableRow>
                ) : null}
              </Fragment>
            );
          })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
