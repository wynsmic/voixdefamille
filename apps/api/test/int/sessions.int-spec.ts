import { createHarness, type Harness } from '../support/harness';

describe('Sessions API (integration)', () => {
  let h: Harness;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    h = await createHarness();
  });
  beforeEach(() => h.reset());
  afterAll(() => h.close());

  async function projectWithSession(ownerToken: string) {
    const { body: project } = await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(ownerToken))
      .send({
        title: 'Souvenirs',
        storyteller: { firstname: 'Marcel', lastname: 'P', phone: '+33600000001' },
      })
      .expect(201);
    const session = await h.prisma.interviewSession.create({
      data: {
        projectId: project.id,
        sequence: 1,
        theme: 'Enfance',
        scheduledAt: new Date('2026-11-10T09:00:00Z'),
        status: 'COMPLETED',
        mode: 'RELATIVE',
        recordings: {
          create: [{ speaker: 'STORYTELLER', storageKey: 'k/storyteller.ogg', durationSec: 60 }],
        },
        transcript: {
          create: {
            status: 'COMPLETED',
            segments: {
              create: [
                { speaker: 'STORYTELLER', startMs: 2000, endMs: 3000, text: 'deux' },
                { speaker: 'INTERVIEWER', startMs: 0, endMs: 1000, text: 'un' },
              ],
            },
          },
        },
      },
    });
    return { project, session };
  }

  it('lists sessions and returns the transcript in time order to members', async () => {
    const alice = await h.signUp('alice');
    const { project, session } = await projectWithSession(alice.token);

    const list = await h
      .http()
      .get(`/api/v1/projects/${project.id}/sessions`)
      .set(bearer(alice.token))
      .expect(200);
    expect(list.body).toEqual([
      expect.objectContaining({ id: session.id, sequence: 1, transcriptStatus: 'COMPLETED' }),
    ]);

    const { body } = await h
      .http()
      .get(`/api/v1/sessions/${session.id}`)
      .set(bearer(alice.token))
      .expect(200);
    expect(body.recordings).toEqual([{ speaker: 'STORYTELLER', durationSec: 60 }]);
    expect(body.transcript.segments.map((s: { text: string }) => s.text)).toEqual(['un', 'deux']);
  });

  it('prevents IDOR: a non-member gets 404, same as an unknown session', async () => {
    const alice = await h.signUp('alice');
    const mallory = await h.signUp('mallory');
    const { session } = await projectWithSession(alice.token);

    const denied = await h
      .http()
      .get(`/api/v1/sessions/${session.id}`)
      .set(bearer(mallory.token))
      .expect(404);
    const missing = await h
      .http()
      .get('/api/v1/sessions/00000000-0000-4000-8000-000000000000')
      .set(bearer(mallory.token))
      .expect(404);
    expect(denied.body.message).toBe(
      missing.body.message.replace('00000000-0000-4000-8000-000000000000', session.id),
    );
  });
});
