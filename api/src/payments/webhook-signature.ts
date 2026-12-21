import { createHmac, timingSafeEqual } from 'node:crypto';

export const signPayload = (raw: Buffer | string, secret: string) =>
  createHmac('sha256', secret).update(raw).digest('hex');

/** Constant-time comparison, so response timing can't be used to guess a valid signature. */
export function verifySignature(raw: Buffer | string, signature: string | undefined, secret: string): boolean {
  if (!signature) return false;
  const expected = Buffer.from(signPayload(raw, secret));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
