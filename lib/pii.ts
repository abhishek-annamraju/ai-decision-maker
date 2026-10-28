/**
 * A conservative PII scrubber, shared with ai-tutor. It runs on a visitor's idea *before* it is sent to
 * the model, so personal data never leaves the app. Deliberately narrow: ideas are full of legitimate
 * numbers, so only patterns that are unmistakably personal are redacted (emails, phone numbers with
 * separators, SSNs, long card-like digit runs). Pure and unit-tested; no side effects.
 */

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Phone: optional +country, then (area) or area, with separators — separators required to avoid
// clobbering plain math like "1234567890" written as an integer.
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/g;
const SSN = /\b\d{3}-\d{2}-\d{4}\b/g;
// Card-like: 4-digit groups separated by spaces/dashes (e.g. 4111 1111 1111 1111), or a long
// contiguous run of 13–19 digits. Redacted only when the digit count reaches card length.
const CARD = /\b(?:\d{4}(?:[ -]\d{4}){2,4}|\d{13,19})\b/g;

/** Replace obvious PII in a string with typed placeholders. Returns the text unchanged if empty. */
export function redactPII(text: string): string {
  if (!text) return text;
  return text
    .replace(EMAIL, "[redacted email]")
    .replace(SSN, "[redacted id]")
    .replace(PHONE, "[redacted phone]")
    .replace(CARD, (m) => (m.replace(/\D/g, "").length >= 13 ? "[redacted number]" : m));
}
