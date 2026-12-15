import { PartialType } from '@nestjs/mapped-types';
import { CreateAuthDto } from './create-borrower-auth.dto.js';

export class UpdateAuthDto extends PartialType(CreateAuthDto) {}
