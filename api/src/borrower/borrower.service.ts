import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterBorrowerDto } from '../auth/dto/create-borrower-auth.dto.js';

@Injectable()
export class BorrowerService {

  constructor(private readonly prisma: PrismaService){}

  /**creating borrower */
  async createBorrower(registerDto: RegisterBorrowerDto){
    const clause: {
      email?: string,
      phone:
    }
  }
 
}
