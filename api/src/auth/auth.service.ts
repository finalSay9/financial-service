import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt'

@Injectable()
export class AuthService {
      constructor(private readonly prisma: PrismaService){}

      async validateUser(phone: string, password: string): Promise<any> {
    const user = await this.prisma.borrower.findUnique({
      where: { phone: phone },
    });
    if (!user) {
      return null
    }
    //check password
    const checkPassword = await bcrypt.compare(password, user.passwordHash);
    //if wrong credentials provided
    if (!checkPassword) {
      return null;
    }
    // Strip out the password hash so it doesn't get passed around the app
    const { passwordHash, ...result } = user;

    return result;
  }
}

