import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../prisma/prisma.service';
import type { CallParticipant, CallRepository, CallView } from '../../domain/call';

const CALL_INCLUDE = {
  creator: true,
  from: true,
  to: true,
  transcript: true,
} satisfies Prisma.CallInclude;

type CallRow = Prisma.CallGetPayload<{ include: typeof CALL_INCLUDE }>;
type UserRow = CallRow['creator'];

function toParticipant(u: UserRow): CallParticipant {
  return {
    id: u.id,
    firstname: u.firstname,
    lastname: u.lastname,
    email: u.email ?? undefined,
    phone: u.phone ?? undefined,
  };
}

function toView(c: CallRow): CallView {
  return {
    id: c.id,
    projectId: c.projectId,
    createdAt: c.createdAt.getTime(),
    recordingUrl: c.recordPath ?? undefined,
    title: c.title ?? undefined,
    summary: c.summary ?? undefined,
    duration: c.duration ?? undefined,
    status: c.status ?? undefined,
    creator: toParticipant(c.creator),
    from: toParticipant(c.from),
    to: toParticipant(c.to),
    transcription: c.transcript
      ? {
          status: c.transcript.status,
          text: c.transcript.text ?? c.transcript.rawTranscript,
          summary: c.transcript.summary ?? undefined,
        }
      : null,
  };
}

@Injectable()
export class PrismaCallRepository implements CallRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listByProject(projectId: string): Promise<CallView[]> {
    const rows = await this.prisma.call.findMany({
      where: { projectId, deletedAt: null },
      include: CALL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toView);
  }

  async findById(callId: string): Promise<CallView | null> {
    const row = await this.prisma.call.findFirst({
      where: { id: callId, deletedAt: null },
      include: CALL_INCLUDE,
    });
    return row ? toView(row) : null;
  }
}
