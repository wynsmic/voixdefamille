/* eslint-disable no-console -- CLI script */
// Local dev seed — safe to re-run (idempotent).
// Usage: npm run db:seed --workspace apps/api (uses POSTGRES_URL from apps/api/.env)
// Re-run it after your first login: it attaches every signed-in user to the demo
// project as OWNER so the project shows up in the UI.
import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient, type ProjectRole } from '../generated/prisma/client';
import { planSessions } from '../modules/projects/domain/session-planner';

if (existsSync('.env')) process.loadEnvFile('.env');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.POSTGRES_URL }),
});

const PROJECT_TITLE = 'Demo — Souvenirs de famille';
const SLOT = { weekday: 2, time: '10:00', timezone: 'Europe/Paris' };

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
    const account = await prisma.account.create({
      data: { kind: 'PERSONAL', name: 'Famille Dupont (démo)', ownerUserId: jeanne.id },
    });
    project = await prisma.project.create({
      data: {
        account: { connect: { id: account.id } },
        title: PROJECT_TITLE,
        status: 'ACTIVE',
        tier: 'RACONTE',
        slotWeekday: SLOT.weekday,
        slotTime: SLOT.time,
        timezone: SLOT.timezone,
        sessionsPlanned: 12,
        storyteller: {
          create: { firstname: 'Marcel', lastname: 'Proust', phone: '+33600000001' },
        },
        glossary: {
          create: [
            { term: 'Combray', kind: 'PLACE' },
            { term: 'Tante Léonie', kind: 'PERSON' },
            { term: 'Françoise', kind: 'PERSON', note: 'Cuisinière de la tante' },
          ],
        },
      },
    });
  }

  await ensureMember(project.id, jeanne.id, 'MEMBER');

  // Attach every user who has signed in (e.g. your own account) as OWNER.
  const others = await prisma.user.findMany({
    where: { id: { not: jeanne.id }, authProviders: { some: {} } },
  });
  let attached = 0;
  for (const u of others) {
    if (await ensureMember(project.id, u.id, 'OWNER')) attached++;
  }

  if ((await prisma.interviewSession.count({ where: { projectId: project.id } })) === 0) {
    // One transaction: a partial run would otherwise never be completed by later runs.
    await prisma.$transaction((tx) => seedSessions(tx, project.id, jeanne.id));
  }

  console.log(`Project "${PROJECT_TITLE}" ready (id: ${project.id})`);
  console.log(`Demo relative: Jeanne (${jeanne.id}); storyteller: Marcel`);
  console.log(`Other users attached as OWNER: ${attached}`);
}

/** Session 1 happened last week (transcript + chapter awaiting approval); the rest are planned. */
async function seedSessions(
  db: Prisma.TransactionClient,
  projectId: string,
  interviewerUserId: string,
) {
  const lastWeek = new Date(Date.now() - 8 * 24 * 3600 * 1000);
  const [first, ...next] = planSessions(SLOT, lastWeek, 12);

  const done = await db.interviewSession.create({
    data: {
      projectId,
      sequence: 1,
      theme: 'Enfance',
      scheduledAt: first,
      status: 'COMPLETED',
      mode: 'RELATIVE',
      interviewerUserId,
      startedAt: first,
      endedAt: new Date(first.getTime() + 21 * 60 * 1000),
      recordings: {
        create: [
          {
            speaker: 'STORYTELLER',
            storageKey: 'demo/session-1/storyteller.ogg',
            durationSec: 1260,
          },
          {
            speaker: 'INTERVIEWER',
            storageKey: 'demo/session-1/interviewer.ogg',
            durationSec: 1260,
          },
        ],
      },
      transcript: {
        create: {
          status: 'COMPLETED',
          text: "Marcel évoque ses souvenirs d'enfance à Combray : les couchers tôt, la madeleine du dimanche et les aubépines du jardin.",
          segments: {
            create: [
              {
                speaker: 'INTERVIEWER',
                startMs: 0,
                endMs: 4500,
                text: 'Bonjour Marcel, raconte-moi ton enfance.',
                confidence: 0.97,
              },
              {
                speaker: 'STORYTELLER',
                startMs: 5000,
                endMs: 12000,
                text: 'Longtemps, je me suis couché de bonne heure...',
                confidence: 0.95,
              },
              {
                speaker: 'STORYTELLER',
                startMs: 13000,
                endMs: 22000,
                text: 'Le dimanche, ma tante Léonie me donnait une madeleine trempée dans le thé.',
                confidence: 0.93,
              },
              {
                speaker: 'INTERVIEWER',
                startMs: 23000,
                endMs: 26000,
                text: "Et le jardin, tu t'en souviens ?",
                confidence: 0.96,
              },
              {
                speaker: 'STORYTELLER',
                startMs: 26500,
                endMs: 33000,
                text: "Oui, les aubépines le long de l'allée, je les revois encore.",
                confidence: 0.94,
              },
            ],
          },
        },
      },
    },
  });

  await db.chapter.create({
    data: {
      projectId,
      sessionId: done.id,
      position: 1,
      title: 'Les dimanches de Combray',
      content:
        'Longtemps, je me suis couché de bonne heure. Le dimanche, à Combray, ma tante Léonie me donnait une madeleine trempée dans son thé…',
      status: 'AWAITING_APPROVAL',
    },
  });

  await db.interviewSession.createMany({
    data: next.map((scheduledAt, i) => ({
      projectId,
      sequence: i + 2,
      scheduledAt,
      status: 'SCHEDULED' as const,
      mode: 'RELATIVE' as const,
      interviewerUserId,
    })),
  });
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
