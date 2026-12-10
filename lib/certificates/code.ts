import { randomInt } from "crypto";

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_SUFFIX_LENGTH = 10;

export function generateCertificateCode(): string {
  let suffix = "";
  for (let i = 0; i < CODE_SUFFIX_LENGTH; i += 1) {
    const index = randomInt(0, CODE_ALPHABET.length);
    suffix += CODE_ALPHABET[index];
  }
  return `VD-${suffix}`;
}

export function generateUniqueCertificateCodes(count: number): string[] {
  if (count < 0 || !Number.isInteger(count)) {
    throw new Error("Certificate count must be a non-negative integer.");
  }

  const codes = new Set<string>();
  while (codes.size < count) {
    codes.add(generateCertificateCode());
  }
  return Array.from(codes);
}
