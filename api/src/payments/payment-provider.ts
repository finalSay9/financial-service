/**
 * Everything the app needs from a mobile-money / card provider. A real provider (Airtel Money,
 * an aggregator, a bank gateway...) is ONE class implementing this interface; nothing else changes.
 */
export interface ChargeRequest { reference: string; amount: string; currency: string; phone: string; description: string }
export interface ChargeResult { providerRef: string; instructions: string; checkoutUrl?: string }

export interface VerifyRequest {
  reference: string; providerRef: string | null; amount: string; createdAt: Date; metadata: Record<string, unknown>;
}
export type VerifyResult =
  | { status: 'PENDING' }
  | { status: 'FAILED'; reason?: string }
  | { status: 'SUCCESS'; amount: string };

export interface WebhookEvent { reference: string }

export interface PaymentProvider {
  readonly name: string;
  /** Ask the provider to collect money (usually sends a prompt to the payer's phone). */
  charge(req: ChargeRequest): Promise<ChargeResult>;
  /**
   * Ask the provider what really happened. Webhooks are only a trigger: the amount and outcome
   * we book always come from here, never from the webhook body, so a forged call can't credit anyone.
   */
  verify(req: VerifyRequest): Promise<VerifyResult>;
  /** Check the webhook is genuinely from the provider (signature) and say which payment it is about. Throws if not. */
  parseWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): WebhookEvent;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
