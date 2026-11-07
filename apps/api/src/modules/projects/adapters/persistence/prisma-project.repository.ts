import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../prisma/prisma.service';
import type {
  DeletionBlocker,
  GlossaryTermInput,
  NewProject,
  ProjectRepository,
  ProjectRole,
  ProjectView,
} from '../../domain/project';

const PROJECT_INCLUDE = {
  storyteller: { select: { id: true, firstname: true, lastname: true, phone: true } },
  members: {
    include: {
      user: {
        select: { id: true, firstname: true, lastname: true, phone: true },
      },
    },
    orderBy: { joinedAt: 'asc' },
  },
  glossary: { select: { id: true, term: true, kind: true, note: true }, orderBy: { term: 'asc' } },
  sessions: {
    select: { id: true, sequence: true, scheduledAt: true, status: true },
    orderBy: { sequence: 'asc' },
  },
  chapters: {
    select: { id: true, position: true, title: true, status: true },
    orderBy: { position: 'asc' },
  },
} satisfies Prisma.ProjectInclude;

type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof PROJECT_INCLUDE }>;

function toView(p: ProjectRow): ProjectView {
  return {
    id: p.id,
    title: p.title,
    status: p.status,
    tier: p.tier,
    interviewMode: p.interviewMode,
    createdAt: p.createdAt.toISOString(),
    storyteller: p.storyteller,
    slot:
      p.slotWeekday !== null && p.slotTime !== null
        ? { weekday: p.slotWeekday, time: p.slotTime, timezone: p.timezone }
        : null,
    sessionsPlanned: p.sessionsPlanned,
    members: p.members.map((m) => ({
      id: m.id,
      role: m.role,
      invitationStatus: m.invitationStatus,
      joinedAt: m.joinedAt.toISOString(),
      user: m.user,
    })),
    glossary: p.glossary.map((g) => ({ ...g, note: g.note ?? undefined })),
    sessions: p.sessions.map((s) => ({ ...s, scheduledAt: s.scheduledAt.toISOString() })),
    chapters: p.chapters,
  };
}

/** Every project belongs to an account; a family's first project creates its personal account. */
async function personalAccountId(
  tx: Prisma.TransactionClient,
  ownerUserId: string,
): Promise<string> {
  // Serialises concurrent first projects of the same owner (one personal account, never two).
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ownerUserId}))`;
  const existing = await tx.account.findFirst({
    where: { ownerUserId, kind: 'PERSONAL' },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  });
  if (existing) return existing.id;
  const owner = await tx.user.findUniqueOrThrow({
    where: { id: ownerUserId },
    select: { firstname: true, lastname: true },
  });
  const name = [owner.firstname, owner.lastname].filter(Boolean).join(' ') || 'Famille';
  const account = await tx.account.create({
    data: { kind: 'PERSONAL', name, ownerUserId },
    select: { id: true },
  });
  return account.id;
}

@Injectable()
export class PrismaProjectRepository implements ProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: NewProject): Promise<ProjectView> {
    const project = await this.prisma.$transaction(async (tx) => {
      const accountId = await personalAccountId(tx, input.ownerUserId);
      return tx.project.create({
        data: {
          account: { connect: { id: accountId } },
          title: input.title,
          tier: input.tier,
          sessionsPlanned: input.sessionsPlanned,
          slotWeekday: input.slot?.weekday,
          slotTime: input.slot?.time,
          timezone: input.slot?.timezone,
          storyteller: { create: { ...input.storyteller } },
          members: {
            create: {
              user: { connect: { id: input.ownerUserId } },
              role: 'OWNER',
              invitationStatus: 'ACCEPTED',
            },
          },
          glossary: { create: input.glossary },
        },
        include: PROJECT_INCLUDE,
      });
    });
    return toView(project);
  }

  async listForUser(userId: string): Promise<ProjectView[]> {
    const rows = await this.prisma.project.findMany({
      where: { members: { some: { userId } } },
      include: PROJECT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toView);
  }

  async findById(projectId: string): Promise<ProjectView | null> {
    const row = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: PROJECT_INCLUDE,
    });
    return row ? toView(row) : null;
  }

  async findRole(projectId: string, userId: string): Promise<ProjectRole | null> {
    const member = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      select: { role: true },
    });
    return member?.role ?? null;
  }

  async rename(projectId: string, title: string): Promise<ProjectView> {
    const row = await this.prisma.project.update({
      where: { id: projectId },
      data: { title },
      include: PROJECT_INCLUDE,
    });
    return toView(row);
  }

  async replaceGlossary(projectId: string, terms: GlossaryTermInput[]): Promise<ProjectView> {
    const row = await this.prisma.project.update({
      where: { id: projectId },
      data: { glossary: { deleteMany: {}, create: terms } },
      include: PROJECT_INCLUDE,
    });
    return toView(row);
  }

  async deletionBlocker(projectId: string): Promise<DeletionBlocker | null> {
    const [recorded, order] = await Promise.all([
      this.prisma.interviewSession.count({
        where: { projectId, OR: [{ startedAt: { not: null } }, { recordings: { some: {} } }] },
      }),
      this.prisma.order.findFirst({ where: { projectId }, select: { id: true } }),
    ]);
    if (recorded > 0) return 'RECORDED_SESSIONS';
    if (order) return 'ORDER';
    return null;
  }

  async delete(projectId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { storytellerId } = await tx.project.delete({
        where: { id: projectId },
        select: { storytellerId: true },
      });
      if (storytellerId) {
        await tx.storyteller.deleteMany({ where: { id: storytellerId, projects: { none: {} } } });
      }
    });
  }
}
