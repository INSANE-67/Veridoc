"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  updateInstitutionStatus,
  type InstitutionDecisionStatus,
} from "./actions";

export type InstitutionItem = {
  id: string;
  name: string;
  contact_email: string;
  status: string;
  created_at: string;
};

type FeedbackState =
  | { type: "success"; message: string }
  | { type: "error"; message: string }
  | null;

type PendingAction = {
  id: string;
  targetStatus: InstitutionDecisionStatus;
} | null;

function formatIndianDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function getStatusBadgeVariant(
  status: string
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "approved") {
    return "default";
  }
  if (status === "rejected") {
    return "destructive";
  }
  if (status === "pending") {
    return "secondary";
  }
  return "outline";
}

function formatStatusLabel(status: string): string {
  if (status === "approved") {
    return "Approved";
  }
  if (status === "rejected") {
    return "Rejected";
  }
  if (status === "pending") {
    return "Pending";
  }
  return status;
}

export function InstitutionsList({
  institutions,
}: {
  institutions: InstitutionItem[];
}) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  async function handleStatusUpdate(
    institutionId: string,
    targetStatus: InstitutionDecisionStatus
  ) {
    setFeedback(null);
    setPendingAction({ id: institutionId, targetStatus });

    const result = await updateInstitutionStatus(institutionId, targetStatus);

    setPendingAction(null);

    if (result.ok) {
      setFeedback({ type: "success", message: result.message });
      router.refresh();
    } else {
      setFeedback({ type: "error", message: result.error });
    }
  }

  if (institutions.length === 0) {
    return (
      <Card className="border-slate-200 bg-white">
        <CardHeader>
          <CardTitle>Institutions</CardTitle>
          <CardDescription>
            Review and manage institution registrations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No institutions have registered yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader>
        <CardTitle>Institutions</CardTitle>
        <CardDescription>
          Review and manage institution registrations.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {feedback ? (
          <p
            role={feedback.type === "error" ? "alert" : "status"}
            className={
              feedback.type === "error"
                ? "rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
                : "rounded-md border border-border bg-muted px-3 py-2 text-sm font-medium text-foreground"
            }
          >
            {feedback.message}
          </p>
        ) : null}

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader className="bg-slate-50/70">
              <TableRow className="border-slate-200">
                <TableHead className="px-4 py-3">Institution</TableHead>
                <TableHead className="px-4 py-3">Contact email</TableHead>
                <TableHead className="px-4 py-3">Status</TableHead>
                <TableHead className="px-4 py-3">Signup date</TableHead>
                <TableHead className="px-4 py-3 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {institutions.map((institution) => {
                const isRowBusy = pendingAction?.id === institution.id;
                const isAnyBusy = pendingAction !== null;

                return (
                  <TableRow key={institution.id} className="border-slate-200">
                    <TableCell className="px-4 py-3 font-medium">
                      {institution.name}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      {institution.contact_email}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge variant={getStatusBadgeVariant(institution.status)}>
                        {formatStatusLabel(institution.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      {formatIndianDate(institution.created_at)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {institution.status === "pending" ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isAnyBusy}
                            onClick={() =>
                              handleStatusUpdate(institution.id, "approved")
                            }
                          >
                            {isRowBusy &&
                            pendingAction?.targetStatus === "approved"
                              ? "Approving..."
                              : "Approve"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isAnyBusy}
                            onClick={() =>
                              handleStatusUpdate(institution.id, "rejected")
                            }
                          >
                            {isRowBusy &&
                            pendingAction?.targetStatus === "rejected"
                              ? "Rejecting..."
                              : "Reject"}
                          </Button>
                        </>
                      ) : null}

                      {institution.status === "approved" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isAnyBusy}
                          onClick={() =>
                            handleStatusUpdate(institution.id, "rejected")
                          }
                        >
                          {isRowBusy &&
                          pendingAction?.targetStatus === "rejected"
                            ? "Revoking..."
                            : "Revoke approval"}
                        </Button>
                      ) : null}

                      {institution.status === "rejected" ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isAnyBusy}
                          onClick={() =>
                            handleStatusUpdate(institution.id, "approved")
                          }
                        >
                          {isRowBusy &&
                          pendingAction?.targetStatus === "approved"
                            ? "Approving..."
                            : "Approve"}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
