"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type InstitutionDecisionStatus = "approved" | "rejected";

export type UpdateInstitutionStatusResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

type UpdatedInstitutionRow = {
  id: string;
  name: string;
  status: string;
};

export async function updateInstitutionStatus(
  institutionId: string,
  newStatus: InstitutionDecisionStatus
): Promise<UpdateInstitutionStatusResult> {
  if (!UUID_REGEX.test(institutionId)) {
    return { ok: false, error: "Invalid institution ID." };
  }

  if (newStatus !== "approved" && newStatus !== "rejected") {
    return { ok: false, error: "Invalid status value." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        ok: false,
        error: "You must be signed in to perform this action.",
      };
    }

    const { data, error } = await supabase
      .from("institutions")
      .update({ status: newStatus })
      .eq("id", institutionId)
      .select("id, name, status")
      .returns<UpdatedInstitutionRow[]>();

    if (error) {
      return {
        ok: false,
        error: error.message || "Update failed or not permitted.",
      };
    }

    if (!data || data.length !== 1) {
      return {
        ok: false,
        error: "Update failed or not permitted.",
      };
    }

    revalidatePath("/admin");

    const actionLabel = newStatus === "approved" ? "approved" : "rejected";
    return {
      ok: true,
      message: `${data[0].name} marked as ${actionLabel}.`,
    };
  } catch {
    return {
      ok: false,
      error: "An unexpected error occurred while updating institution status.",
    };
  }
}
