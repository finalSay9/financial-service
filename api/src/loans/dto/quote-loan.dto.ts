import { IsInt, IsNumber, IsUUID, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class QuoteLoanDto {
  @ApiProperty() @IsUUID() productId!: string;

  @ApiProperty({ example: 1000 })
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }) @Min(1)
  amount!: number;

  @ApiProperty({ example: 6, description: "In the product's term unit (weeks or months)" })
  @IsInt() @Min(1)
  termValue!: number;
}
