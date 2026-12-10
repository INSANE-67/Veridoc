"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapSignUpError(error: AuthError): string {
  const message = error.message.toLowerCase();
  if (
    error.code === "user_already_exists" ||
    error.code === "email_exists" ||
    message.includes("already registered") ||
    message.includes("already exists")
  ) {
    return "An account with this email is already registered.";
  }
  if (
    error.code === "weak_password" ||
    message.includes("weak") ||
    message.includes("password")
  ) {
    return "Password is too weak. Choose a stronger password with at least 8 characters.";
  }
  if (
    error.status === 0 ||
    message.includes("failed to fetch") ||
    message.includes("network")
  ) {
    return "Network error. Please check your connection and try again.";
  }
  return error.message || "Unable to create account. Please try again.";
}

export default function SignUpPage() {
  const router = useRouter();
  const [institutionName, setInstitutionName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedName = institutionName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2 || trimmedName.length > 200) {
      setErrorMessage("Institution name must be between 2 and 200 characters.");
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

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
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            institution_name: trimmedName,
          },
        },
      });

      if (error) {
        setErrorMessage(mapSignUpError(error));
        setIsLoading(false);
        return;
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setErrorMessage("An account with this email is already registered.");
        setIsLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof TypeError) {
        setErrorMessage("Network error. Please check your connection and try again.");
      } else {
        setErrorMessage("An unexpected error occurred. Please try again.");
      }
      setIsLoading(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center p-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Institution Sign Up</CardTitle>
          <CardDescription>
            Create an institution account to register with Veridoc.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="institutionName">Institution name</Label>
              <Input
                id="institutionName"
                name="institutionName"
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                minLength={2}
                maxLength={200}
                disabled={isLoading}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                disabled={isLoading}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                disabled={isLoading}
                required
              />
            </div>
            {errorMessage ? (
              <p
                role="alert"
                className="text-sm font-medium text-destructive"
              >
                {errorMessage}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? "Creating account..." : "Create account"}
            </Button>
          </CardContent>
        </form>
        <CardFooter className="justify-center text-sm text-muted-foreground">
          <span>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary underline underline-offset-4">
              Sign in
            </Link>
          </span>
        </CardFooter>
      </Card>
    </main>
  );
}
