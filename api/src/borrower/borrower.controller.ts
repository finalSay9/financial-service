import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Get,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  SetMetadata,
  ParseUUIDPipe,
} from '@nestjs/common';
import { BorrowerService } from './borrower.service.js';
import { RegisterBorrowerDto } from '../auth/dto/create-borrower-auth.dto.js';


@Controller('borrower')
export class BorrowerController {
  constructor(private readonly borrowerService: BorrowerService) {}

  /**register a borrower */
  @Post('register')
  async register_borrower(@Body() registerDto: RegisterBorrowerDto){
    return await this.borrowerService.createBorrower(registerDto)
  }

}
