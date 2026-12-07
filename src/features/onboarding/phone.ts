/**
 * Phone numbers are stored in E.164 (+2348012345678). People type them in many ways:
 * "0801 234 5678", "+234 801 234 5678", "2348012345678", "٠٨٠١٢٣٤٥٦٧٨".
 */
export const DIAL_CODES = { NG: "234", SA: "966", GH: "233", KE: "254", AE: "971" } as const;
export type DialCountry = keyof typeof DIAL_CODES;

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;

export function toE164(input: string, country: DialCountry): string | null {
  const digits = input.replace(ARABIC_DIGITS, (d) => String(d.charCodeAt(0) & 0xf)).replace(/[\s\-().]/g, "");
  const code = DIAL_CODES[country];
  let national: string;
  if (digits.startsWith("+")) {
    const e164 = digits;
    return /^\+[1-9][0-9]{7,14}$/.test(e164) ? e164 : null;
  } else if (digits.startsWith("00")) {
    return toE164(`+${digits.slice(2)}`, country);
  } else if (digits.startsWith(code) && digits.length > code.length + 7) {
    national = digits.slice(code.length);
  } else {
    national = digits.replace(/^0/, "");
  }
  if (!/^[0-9]{7,12}$/.test(national)) return null;
  const e164 = `+${code}${national}`;
  return /^\+[1-9][0-9]{7,14}$/.test(e164) ? e164 : null;
}
