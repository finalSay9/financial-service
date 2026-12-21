import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoansModule } from '../loans/loans.module.js';
import { BorrowerPaymentsController } from './borrower-payments.controller.js';
import { MockPaymentProvider } from './mock-payment.provider.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider.js';
import { PaymentWebhookController } from './payment-webhook.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [LoansModule],
  controllers: [BorrowerPaymentsController, PaymentWebhookController],
  providers: [
    PaymentsService,
    {
      // Add a real provider here: one `case`, one class that implements PaymentProvider.
      provide: PAYMENT_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService): PaymentProvider => {
        const name = config.get<string>('PAYMENT_PROVIDER') ?? 'mock';
        switch (name) {
          case 'mock':
            if (config.get<string>('NODE_ENV') === 'production') throw new Error('The mock payment provider cannot be used in production');
            return new MockPaymentProvider(config.getOrThrow<string>('PAYMENT_WEBHOOK_SECRET'));
          default:
            throw new Error(`Unknown PAYMENT_PROVIDER "${name}"`);
        }
      },
    },
  ],
})
export class PaymentsModule {}
