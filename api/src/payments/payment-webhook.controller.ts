import {
  BadRequestException, Controller, Headers, HttpCode, Inject, Post, Req, type RawBodyRequest,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider.js';
import { PaymentsService } from './payments.service.js';

/** Public on purpose: the provider calls it. The signature check is the lock. */
@ApiTags('Webhooks')
@Controller('webhooks/payments')
export class PaymentWebhookController {
  constructor(
    private readonly payments: PaymentsService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  @Post()
  @HttpCode(200)
  @SkipThrottle()
  async receive(@Req() req: RawBodyRequest<Request>, @Headers() headers: Record<string, string | string[] | undefined>) {
    if (!req.rawBody) throw new BadRequestException('Missing body');
    const event = this.provider.parseWebhook(req.rawBody, headers); // throws 401 if the signature is wrong
    await this.payments.settleByReference(event.reference);
    return { received: true };
  }
}
