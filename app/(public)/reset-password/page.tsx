"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        const message = error.message.toLowerCase();
        if (
          message.includes("session") ||
          message.includes("jwt") ||
          message.includes("expired")
        ) {
          setErrorMessage(
            "Your reset session is invalid or has expired. Please request a new password reset link."
          );
        } else {
          setErrorMessage(
            error.message || "Unable to update password. Please try again."
          );
        }
        setIsLoading(false);
        return;
      }

      setSuccessMessage("Password updated. Redirecting to dashboard...");
      setIsLoading(false);
      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage(
        "Network error. Please check your connection and try again."
      );
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Reset Password</CardTitle>
          <CardDescription>
            Choose a new password for your institution account.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">New Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                disabled={isLoading || successMessage !== null}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                disabled={isLoading || successMessage !== null}
                required
              />
            </div>

            {errorMessage ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {errorMessage}
              </p>
            ) : null}

            {successMessage ? (
              <p
                role="status"
                className="rounded-md border border-border bg-muted px-3 py-2 text-sm font-medium text-foreground"
              >
                {successMessage}
              </p>
            ) : null}

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || successMessage !== null}
            >
              {isLoading ? "Updating password..." : "Update password"}
            </Button>
          </CardContent>
        </form>
        <CardFooter className="justify-center text-sm text-muted-foreground">
          <Link
            href="/forgot-password"
            className="font-medium text-primary underline underline-offset-4"
          >
            Request a new reset link
          </Link>
        </CardFooter>
      </Card>
    </main>
  );
}
