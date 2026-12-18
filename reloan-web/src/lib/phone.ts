export const E164 = /^\+[1-9]\d{1,14}$/;
/** "+265 99 123 4567" -> "+265991234567" (matches the server's normalization). */
export const normalizePhone = (v: string) => v.replace(/[\s\-()]/g, '');
