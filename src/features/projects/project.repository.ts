import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service'; // Import du service Prisma
import { Project, Prisma } from '@prisma/client';
import { ProjectMetadata } from './types/project.types';

@Injectable()
export class ProjectRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createProject(data: Prisma.ProjectCreateInput): Promise<Project> {
    return this.prisma.project.create({ data });
  }

  async getProjectsByMember(userId: string) {
    const query: Prisma.ProjectFindManyArgs = {
      where: {
        members: {
          some: {
            userId: userId, // <== filtre sur l'appartenance
          },
        },
      },
      include: {
        members: {
          include: {
            user: true, // si tu veux les infos de l’utilisateur dans le membre
          },
        },
        calls: {
          select: {
            id: true,
            createdAt: true,
          },
        },
        chapters: {
          select: {
            id: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    };
    return this.prisma.project.findMany(query);
  }

  getProjectById = async (id: string): Promise<ProjectMetadata | null> => {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                firstname: true,
                lastname: true,
                phone: true,
              },
            },
          },
        },
        calls: {
          select: {
            id: true,
            createdAt: true,
          },
        },
        chapters: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!project) {
      return null;
    }

    // Transform the data to match ProjectMetadata interface
    return {
      id: project.id,
      title: project.title,
      createdAt: project.createdAt.toISOString(),
      members: project.members.map((member) => ({
        id: member.id,
        role: member.role,
        invitationStatus: member.invitationStatus,
        joinedAt: member.joinedAt.toISOString(),
        user: member.user,
      })),
      calls: project.calls.map((call) => ({
        id: call.id,
        createdAt: call.createdAt.toISOString(),
      })),
      chapters: project.chapters.map((chapter) => ({
        id: chapter.id,
      })),
    };
  };

  updateProject = async (
    id: string,
    data: Prisma.ProjectUpdateInput,
  ): Promise<Project> => {
    return this.prisma.project.update({
      where: { id },
      data,
    });
  };

  deleteProject = async (id: string): Promise<Project> => {
    return this.prisma.project.delete({
      where: { id },
    });
  };
}
