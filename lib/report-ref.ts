// Reference numbers for sent reports: LC-YYMMDD-XXXX. The server makes one for
// every report it sends (lib/server/report-handler.ts); the person can quote
// it when they follow up. Pure module (no server-only import), so the browser
// can check the format with isReportRef.
//
// YYMMDD is the UTC send date. XXXX is 4 characters from crypto random bytes,
// using only letters and digits that are hard to mix up (no 0, O, 1, I or L).

export const REF_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const REF_PATTERN = /^LC-\d{6}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

const CODE_LENGTH = 4;
// Bytes from 248 (31 * 8) up are thrown away, so every character is equally likely.
const LIMIT = 256 - (256 % REF_ALPHABET.length);

export type RandomBytes = (n: number) => Uint8Array;

/** Crypto random bytes (Web Crypto: in Node and in the browser). */
const cryptoBytes: RandomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

export function isReportRef(value: unknown): value is string {
  return typeof value === "string" && REF_PATTERN.test(value);
}

/** A new reference number for a report sent at `now`. */
export function makeReportRef(now: Date, randomBytes: RandomBytes = cryptoBytes): string {
  if (Number.isNaN(now.getTime())) throw new Error("makeReportRef: not a date");
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${pad(now.getUTCFullYear() % 100)}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}`;
  let code = "";
  while (code.length < CODE_LENGTH) {
    for (const byte of randomBytes(8)) {
      if (byte < LIMIT && code.length < CODE_LENGTH) code += REF_ALPHABET[byte % REF_ALPHABET.length];
    }
  }
  return `LC-${day}-${code}`;
}
