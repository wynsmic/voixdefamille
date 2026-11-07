import { createHarness, type Harness } from '../support/harness';

describe('Projects API (integration)', () => {
  let h: Harness;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const newProject = {
    title: 'Souvenirs de Jeanne',
    tier: 'BASIQUE',
    storyteller: {
      firstname: 'Jeanne',
      lastname: 'Dupont',
      phone: '+33600000042',
    },
    slot: { weekday: 2, time: '10:00' },
    glossary: [{ term: 'Lorient', kind: 'PLACE' }],
  };

  beforeAll(async () => {
    h = await createHarness();
  });
  beforeEach(() => h.reset());
  afterAll(() => h.close());

  it('rejects unauthenticated and forged requests', async () => {
    await h.http().get('/api/v1/projects').expect(401);
    await h.http().get('/api/v1/projects').set(bearer('not-a-jwt')).expect(401);
  });

  it('creates a project owned by the caller and lists it', async () => {
    const alice = await h.signUp('alice');
    const created = await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send(newProject)
      .expect(201);
    expect(created.body).toMatchObject({
      title: newProject.title,
      status: 'DRAFT',
      tier: 'BASIQUE',
      sessionsPlanned: 6,
      storyteller: newProject.storyteller,
      slot: { weekday: 2, time: '10:00', timezone: 'Europe/Paris' },
      glossary: [{ term: 'Lorient', kind: 'PLACE' }],
      sessions: [],
    });
    // The storyteller is not a user and never a member.
    const roles = (created.body.members as { role: string }[]).map((m) => m.role);
    expect(roles).toEqual(['OWNER']);

    const list = await h.http().get('/api/v1/projects').set(bearer(alice.token)).expect(200);
    expect(list.body).toHaveLength(1);
  });

  it('validates input (400) instead of failing in the database (500)', async () => {
    const alice = await h.signUp('alice');
    await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send({
        title: 'x',
        storyteller: { firstname: 'J', lastname: 'D', phone: '06 12' },
      })
      .expect(400);
    await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send({ title: 'no storyteller' })
      .expect(400);
    await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send({ ...newProject, tier: 'PLATINUM' })
      .expect(400);
    await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send({ ...newProject, slot: { weekday: 8, time: '10:00' } })
      .expect(400);
    await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send({ ...newProject, slot: { weekday: 2, time: '10:00', timezone: 'Nowhere/Land' } })
      .expect(400);
  });

  it('prevents IDOR: another user cannot read, edit or delete the project', async () => {
    const alice = await h.signUp('alice');
    const mallory = await h.signUp('mallory');
    const { body: project } = await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send(newProject);

    await h.http().get(`/api/v1/projects/${project.id}`).set(bearer(mallory.token)).expect(404);
    await h
      .http()
      .put(`/api/v1/projects/${project.id}`)
      .set(bearer(mallory.token))
      .send({ title: 'pwned' })
      .expect(404);
    await h.http().delete(`/api/v1/projects/${project.id}`).set(bearer(mallory.token)).expect(404);
    await h
      .http()
      .put(`/api/v1/projects/${project.id}/glossary`)
      .set(bearer(mallory.token))
      .send({ terms: [] })
      .expect(404);
    await h
      .http()
      .get(`/api/v1/projects/${project.id}/sessions`)
      .set(bearer(mallory.token))
      .expect(404);

    const still = await h
      .http()
      .get(`/api/v1/projects/${project.id}`)
      .set(bearer(alice.token))
      .expect(200);
    expect(still.body.title).toBe(newProject.title);
  });

  it('ignores fields other than the title on update (no mass assignment)', async () => {
    const alice = await h.signUp('alice');
    const { body: project } = await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send(newProject);
    await h
      .http()
      .put(`/api/v1/projects/${project.id}`)
      .set(bearer(alice.token))
      .send({
        ...project,
        title: 'Renamed',
        createdAt: '1970-01-01T00:00:00.000Z',
        status: 'DELIVERED',
        tier: 'INTROSPECTION',
        members: [],
      })
      .expect(200);
    const { body } = await h.http().get(`/api/v1/projects/${project.id}`).set(bearer(alice.token));
    expect(body.title).toBe('Renamed');
    expect(body.createdAt).toBe(project.createdAt);
    expect(body).toMatchObject({ status: 'DRAFT', tier: 'BASIQUE' });
    expect(body.members).toHaveLength(1);
  });

  it('replaces the glossary', async () => {
    const alice = await h.signUp('alice');
    const { body: project } = await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send(newProject);
    const { body } = await h
      .http()
      .put(`/api/v1/projects/${project.id}/glossary`)
      .set(bearer(alice.token))
      .send({ terms: [{ term: 'Tante Léonie', kind: 'PERSON' }, { term: 'Hennebont' }] })
      .expect(200);
    expect(body.glossary).toEqual([
      expect.objectContaining({ term: 'Hennebont', kind: 'OTHER' }),
      expect.objectContaining({ term: 'Tante Léonie', kind: 'PERSON' }),
    ]);
  });

  it('lets the owner delete a project without recordings, storyteller included', async () => {
    const alice = await h.signUp('alice');
    const { body: project } = await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send(newProject);
    await h.http().delete(`/api/v1/projects/${project.id}`).set(bearer(alice.token)).expect(204);
    await h.http().get(`/api/v1/projects/${project.id}`).set(bearer(alice.token)).expect(404);
    expect(await h.prisma.storyteller.count()).toBe(0);
  });

  it('refuses to delete a project with recorded sessions (409)', async () => {
    const alice = await h.signUp('alice');
    const { body: project } = await h
      .http()
      .post('/api/v1/projects')
      .set(bearer(alice.token))
      .send(newProject);
    await h.prisma.interviewSession.create({
      data: {
        projectId: project.id,
        sequence: 1,
        scheduledAt: new Date(),
        status: 'COMPLETED',
        mode: 'RELATIVE',
        startedAt: new Date(),
      },
    });
    await h.http().delete(`/api/v1/projects/${project.id}`).set(bearer(alice.token)).expect(409);
  });

  it('lets several users without a phone sign up (no unique collision)', async () => {
    await h.signUp('google-user-1');
    await h.signUp('google-user-2');
    expect(await h.prisma.user.count({ where: { phone: null } })).toBe(2);
  });
});
