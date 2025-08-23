import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Call, User } from '../../domain/types/call.types';

@Injectable()
export class CallRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findCallsByProjectId(projectId: string): Promise<Call[]> {
    const calls = await this.prisma.call.findMany({
      where: {
        projectId,
      },
      include: {
        creator: true,
        transcript: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return calls.map((call) => this.mapPrismaCallToCall(call));
  }

  private mapPrismaCallToCall(prismaCall: {
    id: string;
    projectId: string;
    createdAt: Date;
    recordingUrl: string | null;
    creator: {
      id: string;
      firstname: string;
      lastname: string;
      email: string | null;
      phone: string;
    };
    transcript: {
      rawTranscript: string;
      summary: string | null;
    } | null;
  }): Call {
    return {
      id: prismaCall.id,
      projectId: prismaCall.projectId,
      createdAt: prismaCall.createdAt.getTime(),
      recordingUrl: prismaCall.recordingUrl || undefined,
      creator: this.mapPrismaUserToUser(prismaCall.creator),
      transcription: prismaCall.transcript
        ? {
            status: 'COMPLETED', // Since the original schema doesn't have status, we'll default it
            text: prismaCall.transcript.rawTranscript,
            summary: prismaCall.transcript.summary || undefined,
          }
        : null,
    };
  }

  private mapPrismaUserToUser(prismaUser: {
    id: string;
    firstname: string;
    lastname: string;
    email: string | null;
    phone: string;
  }): User {
    return {
      id: prismaUser.id,
      firstname: prismaUser.firstname,
      lastname: prismaUser.lastname,
      email: prismaUser.email || undefined,
      phone: prismaUser.phone,
    };
  }
}
