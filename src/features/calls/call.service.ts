import { Injectable } from '@nestjs/common';
import { CallRepository } from './call.repository';
import { Call } from '../../domain/types/call.types';

@Injectable()
export class CallService {
  constructor(private readonly callRepository: CallRepository) {}

  async getCallsByProjectId(projectId: string): Promise<Call[]> {
    const calls = await this.callRepository.findCallsByProjectId(projectId);

    if (!calls || calls.length === 0) {
      return [];
    }

    return calls;
  }

  async getCallById(id: string): Promise<Call | null> {
    return this.callRepository.findCallById(id);
  }
}
