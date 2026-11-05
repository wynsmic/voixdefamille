import { createHarness, type Harness } from '../support/harness';

describe('Projects API (integration)', () => {
  let h: Harness;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const newProject = {
    title: 'Souvenirs de Jeanne',
    interviewee: {
      firstname: 'Jeanne',
      lastname: 'Dupont',
      phone: '+33600000042',
    },
  };

  beforeAll(async () => {
    h = await createHarness();
  });
  beforeEach(() => h.reset());
  afterAll(() => h.close());

  it('rejects unauthenticated and forged requests', async () => {
    await h.http().get('/projects').expect(401);
    await h.http().get('/projects').set(bearer('not-a-jwt')).expect(401);
  });

  it('creates a project owned by the caller and lists it', async () => {
    const alice = await h.signUp('alice');
    const created = await h
      .http()
      .post('/projects')
      .set(bearer(alice.token))
      .send(newProject)
      .expect(201);
    expect(created.body).toMatchObject({ title: newProject.title });
    const roles = (created.body.members as { role: string }[]).map((m) => m.role).sort();
    expect(roles).toEqual(['INTERVIEWEE', 'OWNER']);

    const list = await h.http().get('/projects').set(bearer(alice.token)).expect(200);
    expect(list.body).toHaveLength(1);
  });

  it('validates input (400) instead of failing in the database (500)', async () => {
    const alice = await h.signUp('alice');
    await h
      .http()
      .post('/projects')
      .set(bearer(alice.token))
      .send({
        title: 'x',
        interviewee: { firstname: 'J', lastname: 'D', phone: '06 12' },
      })
      .expect(400);
  });

  it('prevents IDOR: another user cannot read, edit or delete the project', async () => {
    const alice = await h.signUp('alice');
    const mallory = await h.signUp('mallory');
    const { body: project } = await h
      .http()
      .post('/projects')
      .set(bearer(alice.token))
      .send(newProject);

    await h.http().get(`/projects/${project.id}`).set(bearer(mallory.token)).expect(404);
    await h
      .http()
      .put(`/projects/${project.id}`)
      .set(bearer(mallory.token))
      .send({ title: 'pwned' })
      .expect(404);
    await h.http().delete(`/projects/${project.id}`).set(bearer(mallory.token)).expect(404);
    await h.http().get(`/calls?projectId=${project.id}`).set(bearer(mallory.token)).expect(404);

    const still = await h
      .http()
      .get(`/projects/${project.id}`)
      .set(bearer(alice.token))
      .expect(200);
    expect(still.body.title).toBe(newProject.title);
  });

  it('ignores fields other than the title on update (no mass assignment)', async () => {
    const alice = await h.signUp('alice');
    const { body: project } = await h
      .http()
      .post('/projects')
      .set(bearer(alice.token))
      .send(newProject);
    await h
      .http()
      .put(`/projects/${project.id}`)
      .set(bearer(alice.token))
      .send({
        ...project,
        title: 'Renamed',
        createdAt: '1970-01-01T00:00:00.000Z',
        members: [],
      })
      .expect(200);
    const { body } = await h.http().get(`/projects/${project.id}`).set(bearer(alice.token));
    expect(body.title).toBe('Renamed');
    expect(body.createdAt).toBe(project.createdAt);
    expect(body.members).toHaveLength(2);
  });

  it('lets the owner delete a project without calls', async () => {
    const alice = await h.signUp('alice');
    const { body: project } = await h
      .http()
      .post('/projects')
      .set(bearer(alice.token))
      .send(newProject);
    await h.http().delete(`/projects/${project.id}`).set(bearer(alice.token)).expect(204);
    await h.http().get(`/projects/${project.id}`).set(bearer(alice.token)).expect(404);
  });

  it('lets several users without a phone sign up (no unique collision)', async () => {
    await h.signUp('google-user-1');
    await h.signUp('google-user-2');
    expect(await h.prisma.user.count({ where: { phone: null } })).toBe(2);
  });
});
