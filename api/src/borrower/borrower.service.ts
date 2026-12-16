import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterBorrowerDto } from '../auth/dto/create-borrower-auth.dto.js';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';

@Injectable()
export class BorrowerService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ){}

  /**creating borrower */
  async createBorrower(registerDto: RegisterBorrowerDto){
    const clauses: {email?: string, phone?: string} [] = [
      {phone: registerDto.phone}
    ]

    if(registerDto.email){
      clauses.push({email: registerDto.email})
    }

    //checking existing user
    const existingUser = await this.prisma.borrower.findFirst({
      where: {
        OR: clauses
      }
    })

    if(existingUser){
      if(existingUser.phone === registerDto.phone){
        throw new ConflictException("phone number already existing");
      }
      if(registerDto.email && existingUser.email === registerDto.email){
        throw new ConflictException("email already exist");
      }
    }

    //hashing a password
    const passwordHash = await bcrypt.hash(registerDto.password, 12);
    const {password, ...borrorFields} = registerDto

    const borrweer = await this.prisma.borrower.create({
      data: {...borrorFields, passwordHash},
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        occupation: true,

      }
    })

    return {
      message: "user created successfully",
      data: borrweer
    }

  }


  async login(user: any) {
    // FIXED: Used the user ID for 'sub'.... and NOT passwords in the payload
    const payload = { phone: user.phone, sub: user.id };

   return {
     message: 'Login successful',
     access_token: await this.jwtService.signAsync(payload),
     data: {
       id: user.id,
       name: user.name,
       phone: user.phone,
       email: user.email,
       role: user.role,
     },
   };
  }
 
}
