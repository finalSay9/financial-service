import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateLoanProductDto } from './dto/create-loan-product.dto.js';
import { UpdateLoanProductDto } from './dto/update-loan-product.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FeeType, LateFeeType, Prisma } from '../generated/prisma/index.js';



@Injectable()
export class LoanProductsService {
  
  constructor(private readonly prisma: PrismaService){}

  /**Creating loan product */
  async createLoanProduct(loanProductDto: CreateLoanProductDto){
    this.assertBussinessRules(loanProductDto);

  }

  //helper fucntion for dealing with money inside
  private assertBussinessRules(dto: Partial<CreateLoanProductDto>){
    if(
      dto.minTermValue !== undefined &&
      dto.maxTermValue !== undefined &&
      dto.minTermValue > dto.maxTermValue
    ){
      throw new BadRequestException("minTermValue cannot be greater than maxTermValue");
    }

    /**adjust enum numbers to match the schema */
    if(dto.processingFeeType === FeeType.PERCENTAGE &&
      dto.processingFeeRate === null
    ) {
      throw new BadRequestException("processingFeeRate is requred when processingType is Percentage");
    }

    if(dto.lateFeeType === LateFeeType.FIXED &&
      dto.lateFeeAmount === null
    ){
      throw new BadRequestException("lateFeeAmount is required when lateFeeType is Fixed");
    }

    if (dto.lateFeeType === LateFeeType.PERCENTAGE && dto.lateFeeRate == null) {
      throw new BadRequestException(
        'lateFeeRate is required when lateFeeType is PERCENTAGE',
      );
    }
  }
  private handlePrismaError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2002') {
        throw new ConflictException('A loan product with this name already exists');
      }
      if (e.code === 'P2025') {
        throw new NotFoundException('Loan product not found');
      }
    }
    throw e;
  }
}

