// src/common/validation.helpers.ts
import { Transform } from 'class-transformer';

// ---------- Regex constants ----------

// Strict E.164: a leading "+", country code can't start with 0, max 15 digits.
export const E164_REGEX = /^\+[1-9]\d{1,14}$/;

// At least one lowercase, one uppercase, one digit and one symbol.
// Any non-alphanumeric, non-space character counts as a symbol.
export const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s]).+$/;

export const PASSWORD_MESSAGE =
  'Password must contain an uppercase letter, a lowercase letter, a number and a special character';

// ---------- Transform decorators ----------

/** Trim surrounding whitespace on strings. */
export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

/** Trim + lowercase. An empty string becomes undefined so @IsOptional() skips it. */
export const NormalizeEmail = () =>
  Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const email = value.trim().toLowerCase();
    return email === '' ? undefined : email;
  });

/** Strip spaces, dashes and brackets so "+265 99 123 4567" becomes "+265991234567". */
export const NormalizePhone = () =>
  Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/[\s\-()]/g, '') : value,
  );
