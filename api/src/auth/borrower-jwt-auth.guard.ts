import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class BorrowerJwtAuthGuard extends AuthGuard('borrower-jwt') {}
