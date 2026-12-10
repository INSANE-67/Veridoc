"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function DownloadPdfButton({
  institutionId,
  certificateCode,
}: {
  institutionId: string;
  certificateCode: string;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleDownload() {
    if (isLoading) {
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.storage
        .from("certificate-pdfs")
        .download(`${institutionId}/${certificateCode}.pdf`);

      if (error || !data) {
        setErrorMessage("Could not download PDF. Please try again.");
        setIsLoading(false);
        return;
      }

      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${certificateCode}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setIsLoading(false);
    } catch {
      setErrorMessage("Network error downloading PDF.");
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isLoading}
        onClick={handleDownload}
      >
        {isLoading ? "Downloading..." : "Download PDF"}
      </Button>
      {errorMessage ? (
        <p role="alert" className="text-xs text-destructive">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
