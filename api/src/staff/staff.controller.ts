import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { StaffService } from './staff.service.js';

import { UpdateStaffDto } from './dto/update-staff.dto.js';
import { CreateStaffDto } from '../auth/dto/create-staff-auth.dto.js';

@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  //create staff
  @Post()
  async createStaff(@Body() staffDto: CreateStaffDto, actor: string){
    return this.staffService.create(staffDto, actor)
  }
}
