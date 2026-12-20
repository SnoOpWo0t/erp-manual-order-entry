/**
 * Bangladeshi mobile number helpers.
 *
 * Accepted input formats (spaces, dashes, dots and parentheses are ignored):
 *   01711000001 · +8801711000001 · 8801711000001 · 01711-000001
 * Canonical stored format: 01XXXXXXXXX (11 digits).
 */

const LOCAL_MOBILE_PATTERN = /^01[3-9]\d{8}$/;

/** Strip formatting characters and convert the +880 / 880 prefix to 0. */
export function normalizePhone(raw: string): string {
  const compact = raw.trim().replace(/[\s().-]/g, "");
  if (compact.startsWith("+880")) return `0${compact.slice(4)}`;
  if (compact.startsWith("880") && compact.length === 13) return `0${compact.slice(3)}`;
  return compact;
}

export function isValidLocalMobile(phone: string): boolean {
  return LOCAL_MOBILE_PATTERN.test(phone);
}

/**
 * Digits to use when searching by a (possibly partial) phone number.
 * Only terms that look like a phone number qualify, so "ORD-1001" or
 * "Rahim" never match against phone numbers.
 * "+880 1711" → "01711", "1711" → "1711", "Rahim" → "", "ORD-1001" → "".
 */
export function phoneSearchDigits(term: string): string {
  if (!/^[\d\s()+.-]+$/.test(term)) return "";
  const digits = term.replace(/\D/g, "");
  return digits.startsWith("880") && digits.length > 3 ? `0${digits.slice(3)}` : digits;
}

/** Display format: 01711-000001 */
export function formatPhone(phone: string): string {
  return LOCAL_MOBILE_PATTERN.test(phone) ? `${phone.slice(0, 5)}-${phone.slice(5)}` : phone;
}
