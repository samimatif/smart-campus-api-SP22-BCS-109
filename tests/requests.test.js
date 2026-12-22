const request = require('supertest');
const app = require('../src/app');
const ServiceRequest = require('../src/models/ServiceRequest');
const { connectTestDb, clearDb, disconnectTestDb, createUser, tokenFor } = require('./helpers');

const base = '/api/requests';
const stats = base + '/stats/unresolved-by-category';
const fields = { category: 'Library', description: 'Journal access needed' };
let owner, other, admin, ownerId, path;

beforeAll(async () => {
  await connectTestDb();
  await clearDb();
  const student = await createUser({ email: 'owner@test.edu' });
  ownerId = student.id;
  owner = 'Bearer ' + tokenFor(student);
  other = 'Bearer ' + tokenFor(await createUser({ email: 'other@test.edu' }));
  admin = 'Bearer ' + tokenFor(await createUser({ email: 'admin@test.edu', role: 'admin' }));
});

beforeEach(async () => {
  await ServiceRequest.deleteMany({});
  const doc = await ServiceRequest.create({ ...fields, createdBy: ownerId });
  path = base + '/' + doc.id;
});

afterAll(disconnectTestDb);

test('registration, login and profile omit the password and keep the student role', async () => {
  const credentials = { email: 'new@test.edu', password: 'example123' };
  const registered = await request(app).post('/api/auth/register')
    .send({ ...credentials, name: 'Example', role: 'admin' }).expect(201);
  const loggedIn = await request(app).post('/api/auth/login').send(credentials).expect(200);
  const profile = await request(app).get('/api/auth/me')
    .set('Authorization', 'Bearer ' + loggedIn.body.token).expect(200);
  for (const response of [registered, loggedIn, profile]) {
    expect(response.body.user).toMatchObject({ role: 'student', email: credentials.email });
    expect(response.body.user).not.toHaveProperty('password');
  }
  await request(app).post('/api/auth/register')
    .send({ ...credentials, name: 'Example' }).expect(409);
});

test('only the owner and administrators can see a request', async () => {
  for (const token of [owner, admin]) {
    await request(app).get(path).set('Authorization', token).expect(200);
  }
  await request(app).get(path).set('Authorization', other).expect(403);
  await request(app).get(path).expect(401);
  const list = await request(app).get(base).set('Authorization', other).expect(200);
  expect(list.body).toMatchObject({ data: [], total: 0 });
});

test('students cannot assign requests, set status or read statistics', async () => {
  await request(app).patch(path + '/assign').set('Authorization', owner)
    .send({ assignedTo: 'Desk' }).expect(403);
  await request(app).patch(path + '/status').set('Authorization', owner)
    .send({ status: 'Assigned' }).expect(403);
  await request(app).get(stats).set('Authorization', other).expect(403);
});

test('only a single forward step is allowed, including on assignment', async () => {
  const change = (status) => request(app).patch(path + '/status')
    .set('Authorization', admin).send({ status });
  await change('In Progress').expect(400);
  await request(app).patch(path + '/assign').set('Authorization', admin)
    .send({ assignedTo: 'Desk' }).expect(200);
  await change('Assigned').expect(400);
  await change('Submitted').expect(400);
  for (const status of ['In Progress', 'Resolved', 'Closed']) {
    await change(status).expect(200);
  }
  await request(app).patch(path + '/assign').set('Authorization', admin)
    .send({ assignedTo: 'Desk' }).expect(400);
});

test('statistics group open requests by category and exclude both finished statuses', async () => {
  await ServiceRequest.insertMany(['Assigned', 'In Progress', 'Resolved', 'Closed'].map(status => ({
    ...fields, category: 'IT Support', status, createdBy: ownerId,
  })));
  const res = await request(app).get(stats).set('Authorization', admin).expect(200);
  expect(res.body.data).toEqual([{ category: 'IT Support', count: 2 }, { category: 'Library', count: 1 }]);
});

test('bad input gives a short 400 response, and a missing record gives 404', async () => {
  const invalidId = await request(app).get(base + '/bad-id').set('Authorization', owner).expect(400);
  const tooLong = await request(app).post(base).set('Authorization', owner)
    .send({ ...fields, description: 'x'.repeat(1001) }).expect(400);
  const malformed = await request(app).post(base).set('Authorization', owner)
    .type('json').send('{').expect(400);
  for (const response of [invalidId, tooLong, malformed]) {
    expect(response.body).toEqual({ message: expect.any(String) });
  }
  await request(app).get(base + '/000000000000000000000001').set('Authorization', owner).expect(404);
});
