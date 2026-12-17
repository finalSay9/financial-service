// Mirrors the backend rules (PASSWORD_REGEX + length 8-64) for instant feedback.
// The server stays the source of truth.
export const passwordRules = [
  { label: '8 to 64 characters', test: (p: string) => p.length >= 8 && p.length <= 64 },
  { label: 'An uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'A lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { label: 'A number', test: (p: string) => /\d/.test(p) },
  { label: 'A symbol (e.g. @ # ! ?)', test: (p: string) => /[^A-Za-z\d\s]/.test(p) },
];
