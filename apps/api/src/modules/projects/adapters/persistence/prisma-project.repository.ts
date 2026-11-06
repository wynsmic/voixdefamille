import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../prisma/prisma.service';
import type { NewProject, ProjectRepository, ProjectRole, ProjectView } from '../../domain/project';

const PROJECT_INCLUDE = {
  members: {
    include: {
      user: {
        select: { id: true, firstname: true, lastname: true, phone: true },
      },
    },
  },
  calls: { select: { id: true, createdAt: true } },
  chapters: { select: { id: true } },
} satisfies Prisma.ProjectInclude;

type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof PROJECT_INCLUDE }>;

function toView(p: ProjectRow): ProjectView {
  return {
    id: p.id,
    title: p.title,
    createdAt: p.createdAt.toISOString(),
    members: p.members.map((m) => ({
      id: m.id,
      role: m.role,
      invitationStatus: m.invitationStatus,
      joinedAt: m.joinedAt.toISOString(),
      user: m.user,
    })),
    calls: p.calls.map((c) => ({
      id: c.id,
      createdAt: c.createdAt.toISOString(),
    })),
    chapters: p.chapters,
  };
}

@Injectable()
export class PrismaProjectRepository implements ProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: NewProject): Promise<ProjectView> {
    const { interviewee } = input;
    const project = await this.prisma.project.create({
      data: {
        title: input.title,
        members: {
          create: [
            {
              user: { connect: { id: input.ownerUserId } },
              role: 'OWNER',
              invitationStatus: 'ACCEPTED',
            },
            {
              user: {
                connectOrCreate: {
                  where: { phone: interviewee.phone },
                  create: { ...interviewee },
                },
              },
              role: 'INTERVIEWEE',
              invitationStatus: 'NOT_REQUESTED',
            },
          ],
        },
      },
      include: PROJECT_INCLUDE,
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
    const member = await this.prisma.projectMember.findFirst({
      where: { projectId, userId },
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

  countCalls(projectId: string): Promise<number> {
    return this.prisma.call.count({ where: { projectId } });
  }

  async delete(projectId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.chapter.deleteMany({ where: { projectId } }),
      this.prisma.projectMember.deleteMany({ where: { projectId } }),
      this.prisma.project.delete({ where: { id: projectId } }),
    ]);
  }
}
