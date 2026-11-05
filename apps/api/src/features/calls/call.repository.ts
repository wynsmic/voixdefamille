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
        from: true,
        to: true,
        transcript: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return calls.map((call) => this.mapPrismaCallToCall(call));
  }

  async findCallById(id: string): Promise<Call | null> {
    const call = await this.prisma.call.findUnique({
      where: { id },
      include: {
        creator: true,
        from: true,
        to: true,
        transcript: true,
      },
    });

    return call ? this.mapPrismaCallToCall(call) : null;
  }

  private mapPrismaCallToCall(prismaCall: {
    id: string;
    projectId: string;
    createdAt: Date;
    recordPath: string | null;
    title: string | null;
    summary: string | null;
    duration: number | null;
    status: string | null;
    creator: {
      id: string;
      firstname: string;
      lastname: string;
      email: string | null;
      phone: string;
    };
    from: {
      id: string;
      firstname: string;
      lastname: string;
      email: string | null;
      phone: string;
    };
    to: {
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
      recordingUrl: prismaCall.recordPath || undefined,
      title: prismaCall.title || undefined,
      summary: prismaCall.summary || undefined,
      duration: prismaCall.duration ?? undefined,
      status: prismaCall.status || undefined,
      creator: this.mapPrismaUserToUser(prismaCall.creator),
      from: this.mapPrismaUserToUser(prismaCall.from),
      to: this.mapPrismaUserToUser(prismaCall.to),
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
