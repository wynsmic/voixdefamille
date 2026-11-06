/* eslint-disable no-console -- CLI script */
// Local dev seed — safe to re-run (idempotent).
// Usage: npm run db:seed --workspace apps/api (uses POSTGRES_URL from apps/api/.env)
// Re-run it after your first login: it attaches every synced user to the demo
// project as OWNER so the project shows up in the UI.
import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type ProjectRole } from '../generated/prisma/client';

if (existsSync('.env')) process.loadEnvFile('.env');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.POSTGRES_URL }),
});

const PROJECT_TITLE = 'Demo — Souvenirs de famille';

async function ensureMember(projectId: string, userId: string, role: ProjectRole) {
  const existing = await prisma.projectMember.findFirst({
    where: { projectId, userId },
  });
  if (!existing) {
    await prisma.projectMember.create({
      data: { projectId, userId, role, invitationStatus: 'ACCEPTED' },
    });
    return true;
  }
  return false;
}

async function main() {
  const marcel = await prisma.user.upsert({
    where: { phone: '+33600000001' },
    update: {},
    create: {
      firstname: 'Marcel',
      lastname: 'Proust',
      email: 'marcel.demo@example.com',
      phone: '+33600000001',
    },
  });

  const jeanne = await prisma.user.upsert({
    where: { phone: '+33600000002' },
    update: {},
    create: {
      firstname: 'Jeanne',
      lastname: 'Dupont',
      email: 'jeanne.demo@example.com',
      phone: '+33600000002',
    },
  });

  let project = await prisma.project.findFirst({
    where: { title: PROJECT_TITLE },
  });
  if (!project) {
    project = await prisma.project.create({ data: { title: PROJECT_TITLE } });
  }

  await ensureMember(project.id, marcel.id, 'INTERVIEWEE');
  await ensureMember(project.id, jeanne.id, 'MEMBER');

  // Attach every other user (e.g. your Auth0-synced account) as OWNER.
  const others = await prisma.user.findMany({
    where: { id: { notIn: [marcel.id, jeanne.id] } },
  });
  let attached = 0;
  for (const u of others) {
    if (await ensureMember(project.id, u.id, 'OWNER')) attached++;
  }

  let call = await prisma.call.findFirst({ where: { projectId: project.id } });
  if (!call) {
    call = await prisma.call.create({
      data: {
        projectId: project.id,
        createdBy: jeanne.id,
        fromId: jeanne.id,
        toId: marcel.id,
        duration: 245,
        status: 'COMPLETED',
        title: 'Premier appel — enfance à Combray',
        summary:
          "Marcel raconte ses souvenirs d'enfance : les soirées en famille, la madeleine du dimanche et le jardin de sa tante.",
      },
    });

    await prisma.transcript.create({
      data: {
        callId: call.id,
        status: 'COMPLETED',
        rawTranscript:
          "Jeanne: Bonjour Marcel, raconte-moi ton enfance.\nMarcel: Longtemps, je me suis couché de bonne heure...\nMarcel: Le dimanche, ma tante me donnait une madeleine trempée dans le thé.\nJeanne: Et le jardin, tu t'en souviens ?\nMarcel: Oui, les aubépines le long de l'allée, je les revois encore.",
        text: "Marcel évoque ses souvenirs d'enfance à Combray : les couchers tôt, la madeleine du dimanche et les aubépines du jardin.",
        summary: "Souvenirs d'enfance de Marcel : rituels familiaux, la madeleine, le jardin.",
        topics: ['enfance', 'famille', 'souvenirs'],
        speakerSegments: {
          create: [
            {
              speaker: 'Jeanne',
              startTime: 0,
              endTime: 4.5,
              text: 'Bonjour Marcel, raconte-moi ton enfance.',
              confidence: 0.97,
            },
            {
              speaker: 'Marcel',
              startTime: 5.0,
              endTime: 12.0,
              text: 'Longtemps, je me suis couché de bonne heure...',
              confidence: 0.95,
            },
            {
              speaker: 'Marcel',
              startTime: 13.0,
              endTime: 22.0,
              text: 'Le dimanche, ma tante me donnait une madeleine trempée dans le thé.',
              confidence: 0.93,
            },
          ],
        },
      },
    });
  }

  console.log(`Project "${PROJECT_TITLE}" ready (id: ${project.id})`);
  console.log(`Demo users: Marcel (${marcel.id}), Jeanne (${jeanne.id})`);
  console.log(`Other users attached as OWNER: ${attached}`);
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
