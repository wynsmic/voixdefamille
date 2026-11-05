import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { CallService } from './call.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { Call } from '../../domain/types/call.types';

@Controller('calls')
export class CallController {
  constructor(private readonly callService: CallService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async getCallsByProjectId(
    @Query('projectId') projectId: string,
  ): Promise<Call[]> {
    if (!projectId) {
      throw new BadRequestException('projectId query parameter is required');
    }

    // TODO: Add authorization check to ensure user has access to this project
    // This would typically involve checking if the user is a member of the project

    return this.callService.getCallsByProjectId(projectId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getCallById(@Param('id') id: string): Promise<Call> {
    const call = await this.callService.getCallById(id);
    if (!call) {
      throw new NotFoundException(`Call ${id} not found`);
    }
    return call;
  }
}
