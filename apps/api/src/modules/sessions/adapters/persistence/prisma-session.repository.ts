import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../prisma/prisma.service';
import type { SessionDetail, SessionRepository, SessionSummary } from '../../domain/session';

const SUMMARY_INCLUDE = {
  interviewer: { select: { id: true, firstname: true, lastname: true } },
  transcript: { select: { status: true } },
  chapter: { select: { id: true, title: true, status: true } },
} satisfies Prisma.InterviewSessionInclude;

const DETAIL_INCLUDE = {
  ...SUMMARY_INCLUDE,
  recordings: { select: { speaker: true, durationSec: true }, orderBy: { speaker: 'asc' } },
  transcript: {
    select: {
      status: true,
      language: true,
      segments: {
        select: { speaker: true, startMs: true, endMs: true, text: true },
        orderBy: { startMs: 'asc' },
      },
    },
  },
} satisfies Prisma.InterviewSessionInclude;

type SummaryRow = Prisma.InterviewSessionGetPayload<{ include: typeof SUMMARY_INCLUDE }>;
type DetailRow = Prisma.InterviewSessionGetPayload<{ include: typeof DETAIL_INCLUDE }>;

function toSummary(s: SummaryRow | DetailRow): SessionSummary {
  return {
    id: s.id,
    projectId: s.projectId,
    sequence: s.sequence,
    theme: s.theme,
    scheduledAt: s.scheduledAt.toISOString(),
    status: s.status,
    mode: s.mode,
    startedAt: s.startedAt?.toISOString() ?? null,
    endedAt: s.endedAt?.toISOString() ?? null,
    interviewer: s.interviewer,
    transcriptStatus: s.transcript?.status ?? null,
    chapter: s.chapter,
  };
}

function toDetail(s: DetailRow): SessionDetail {
  return { ...toSummary(s), recordings: s.recordings, transcript: s.transcript };
}

@Injectable()
export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listByProject(projectId: string): Promise<SessionSummary[]> {
    const rows = await this.prisma.interviewSession.findMany({
      where: { projectId },
      include: SUMMARY_INCLUDE,
      orderBy: { sequence: 'asc' },
    });
    return rows.map(toSummary);
  }

  async findById(sessionId: string): Promise<SessionDetail | null> {
    const row = await this.prisma.interviewSession.findUnique({
      where: { id: sessionId },
      include: DETAIL_INCLUDE,
    });
    return row ? toDetail(row) : null;
  }
}
