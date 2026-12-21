import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { ChargeRequest, ChargeResult, PaymentProvider, VerifyRequest, VerifyResult, WebhookEvent } from './payment-provider.js';
import { verifySignature } from './webhook-signature.js';


/**
 * Development stand-in. Succeeds 3 seconds after the charge; phone numbers ending in 0000 are declined.
 * Refuses to run in production (see PaymentsModule).
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';
  constructor(private readonly webhookSecret: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    return {
      providerRef: `mock_${req.reference}`,
      instructions: 'Test mode: the payment completes by itself in a few seconds. Numbers ending in 0000 are declined.',
    };
  }

  async verify(req: VerifyRequest): Promise<VerifyResult> {
    if (Date.now() - req.createdAt.getTime() < 3000) return { status: 'PENDING' };
    if (String(req.metadata.phone ?? '').endsWith('0000')) return { status: 'FAILED', reason: 'Declined (test number)' };
    return { status: 'SUCCESS', amount: req.amount };
  }

  parseWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): WebhookEvent {
    const sig = headers['x-signature'];
    if (!verifySignature(rawBody, Array.isArray(sig) ? sig[0] : sig, this.webhookSecret)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
    const body = JSON.parse(rawBody.toString('utf8')) as { reference?: unknown };
    if (typeof body.reference !== 'string') throw new BadRequestException('Missing reference');
    return { reference: body.reference };
  }
}
