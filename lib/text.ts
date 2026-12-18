// Small text checks used for drafts and AI output. Pure module.

/** Words that contain at least one letter or number (bullets and dashes do not count). */
export function countWords(text: string): number {
  return text.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const URL_LIKE = /\bhttps?:\/\/|\bwww\./i;
const ISO_DATE = /\b\d{4}-\d{2}-\d{2}\b/g;
/** 10 or more digits, allowing spaces, dots or dashes between them (Nigerian numbers have 11). */
const PHONE_LIKE = /\+?\d(?:[\s.-]?\d){9,}/;

/** True when the text contains something that looks like an email, a web link or a phone number. */
export function looksLikeContact(text: string): boolean {
  const noDates = text.replace(ISO_DATE, "");
  return EMAIL.test(noDates) || URL_LIKE.test(noDates) || PHONE_LIKE.test(noDates);
}

/** Remove emails, links and phone-like numbers from free text, then tidy spaces. */
export function stripContacts(text: string): string {
  return text
    .replace(new RegExp(EMAIL.source, "g"), "")
    .replace(/\b(?:https?:\/\/|www\.)\S*/gi, "")
    .replace(new RegExp(PHONE_LIKE.source, "g"), "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
