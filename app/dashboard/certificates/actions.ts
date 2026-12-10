"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RevokeCertificateResult =
  | { ok: true }
  | { ok: false; error: string };

export async function revokeCertificate(
  certificateId: string,
  reason: string
): Promise<RevokeCertificateResult> {
  if (!UUID_REGEX.test(certificateId)) {
    return {
      ok: false,
      error: "Could not revoke this certificate. It may already be revoked.",
    };
  }

  const trimmedReason =
    typeof reason === "string" ? reason.trim().slice(0, 200) : "";
  const normalizedReason = trimmedReason.length > 0 ? trimmedReason : null;

  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("revoke_certificate", {
      p_certificate_id: certificateId,
      p_reason: normalizedReason,
    });

    if (error) {
      return {
        ok: false,
        error: "Could not revoke this certificate. It may already be revoked.",
      };
    }

    revalidatePath("/dashboard/certificates");
    revalidatePath("/dashboard/audit");
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Could not revoke this certificate. It may already be revoked.",
    };
  }
}
