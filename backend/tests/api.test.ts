/**
 * Integration tests for the public API.
 * Requires a migrated + seeded database (DATABASE_URL). Payment flows are covered in payments.test.ts.
 *   npm test
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

let server: Server;
let base = '';
const runId = Date.now().toString(36);
const email = (tag: string) => `test+${tag}-${runId}@example.org`;

const json = async (path: string, init?: RequestInit & { body?: string }) => {
  const res = await fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  const type = res.headers.get('content-type') ?? '';
  return { res, status: res.status, body: type.includes('json') ? await res.json() : await res.arrayBuffer() };
};
const post = (path: string, data: unknown) => json(path, { method: 'POST', body: JSON.stringify(data) });
/** Valid spam-guard meta fields (form rendered 5 seconds ago, honeypot empty). */
const human = () => ({ _hp: '', _ts: Date.now() - 5000 });

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  // Clean up rows created by this run.
  await prisma.eventRegistration.deleteMany({ where: { email: { contains: runId } } });
  await prisma.volunteer.deleteMany({ where: { email: { contains: runId } } });
  await prisma.contactEnquiry.deleteMany({ where: { email: { contains: runId } } });
  await prisma.newsletterSubscriber.deleteMany({ where: { email: { contains: runId } } });
  await prisma.donation.deleteMany({ where: { donor: { email: { contains: runId } } } });
  await prisma.donor.deleteMany({ where: { email: { contains: runId } } });
  await prisma.$disconnect();
  server.close();
});

describe('content endpoints', () => {
  test('organization hides unverified registration details', async () => {
    const { status, body } = await json('/api/organization');
    assert.equal(status, 200);
    // Name and verification state are whatever the admin set (Admin → About Us & Organisation).
    const org = await prisma.organization.findFirstOrThrow({
      orderBy: { id: 'asc' },
      select: { name: true, registrationVerified: true, registrationNumber: true },
    });
    assert.equal(body.data.name, org.name);
    assert.equal(body.data.registration.verified, org.registrationVerified);
    // The registration number is published only once it is marked verified.
    assert.equal(body.data.registration.number, org.registrationVerified ? org.registrationNumber : null);
  });

  test('causes list, filter and detail (by slug and id)', async () => {
    const list = await json('/api/causes');
    assert.ok(list.body.data.length >= 6);
    const filtered = await json('/api/causes?category=Healthcare');
    assert.ok(filtered.body.data.every((c: { category: string }) => c.category === 'Healthcare'));
    const bySlug = await json('/api/causes/education-for-everyone');
    assert.ok(Array.isArray(bySlug.body.data.objectives));
    const byId = await json(`/api/causes/${bySlug.body.data.id}`);
    assert.equal(byId.body.data.slug, 'education-for-everyone');
  });

  test('projects filter by status', async () => {
    const { body } = await json('/api/projects?status=COMPLETED');
    assert.ok(body.data.length > 0);
    assert.ok(body.data.every((p: { status: string }) => p.status === 'COMPLETED'));
  });

  test('invalid params are rejected', async () => {
    assert.equal((await json('/api/projects?status=NOPE')).status, 422);
    assert.equal((await json('/api/causes/%3Cscript%3E')).status, 422);
  });

  test('admin API is not reachable without the CSRF header and a session', async () => {
    // Plain requests (no X-Requested-With header) are refused outright.
    for (const p of ['/api/admin/dashboard', '/api/admin/donations', '/api/admin/organization']) assert.equal((await json(p)).status, 403);
    assert.equal((await json('/api/admin/dashboard', { headers: { 'X-Requested-With': 'ght-admin' } })).status, 401);
  });

  test('write methods on content are not available', async () => {
    assert.equal((await post('/api/causes', { title: 'x' })).status, 404);
  });
});

describe('forms & spam protection', () => {
  const volunteer = {
    fullName: 'Asha Test',
    email: email('vol'),
    phone: '9876543210',
    dateOfBirth: '1995-06-15',
    address: '12 Example Street',
    city: 'Chennai',
    occupation: 'Engineer',
    skills: ['Teaching', 'Design'],
    interests: ['Education'],
    availability: 'Weekends',
    consent: true,
  };

  test('volunteer registration succeeds and stores data', async () => {
    const r = await post('/api/volunteers', { ...volunteer, ...human() });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.match(r.body.data.referenceId, /^GHT-VOL-/);
    const row = await prisma.volunteer.findUnique({ where: { referenceId: r.body.data.referenceId } });
    assert.deepEqual(JSON.parse(row!.skills), ['Teaching', 'Design']);
  });

  test('volunteer under 18 is rejected', async () => {
    const r = await post('/api/volunteers', { ...volunteer, dateOfBirth: `${new Date().getFullYear() - 10}-01-01`, ...human() });
    assert.equal(r.status, 422);
    assert.ok(r.body.details.fields.dateOfBirth);
  });

  test('honeypot and instant submissions are rejected', async () => {
    assert.equal((await post('/api/volunteers', { ...volunteer, _hp: 'bot', _ts: Date.now() - 5000 })).status, 400);
    assert.equal((await post('/api/volunteers', { ...volunteer, _hp: '', _ts: Date.now() })).status, 400);
    assert.equal((await post('/api/contact', { fullName: 'X Y', email: email('c'), subject: 'Hi', message: 'hello there' })).status, 400);
  });

  test('contact enquiry is stored', async () => {
    const r = await post('/api/contact', {
      fullName: 'Ravi Test',
      email: email('contact'),
      subject: 'Partnership enquiry',
      message: 'We would like to discuss a partnership with your trust.',
      ...human(),
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.match(r.body.data.referenceId, /^GHT-ENQ-/);
  });

  test('link-stuffed messages are rejected', async () => {
    const r = await post('/api/contact', {
      fullName: 'Spam Bot',
      email: email('spam'),
      subject: 'Deal',
      message: 'http://a.com http://b.com http://c.com buy now',
      ...human(),
    });
    assert.equal(r.status, 400);
  });

  test('newsletter subscribe is idempotent, unsubscribe works', async () => {
    const e = email('news');
    assert.equal((await post('/api/newsletter', { email: e, ...human() })).status, 201);
    assert.equal((await post('/api/newsletter', { email: e, ...human() })).status, 200);
    const sub = await prisma.newsletterSubscriber.findUnique({ where: { email: e } });
    assert.equal((await post('/api/newsletter/unsubscribe', { token: sub!.unsubscribeToken })).status, 200);
    const after = await prisma.newsletterSubscriber.findUnique({ where: { email: e } });
    assert.equal(after?.status, 'UNSUBSCRIBED');
  });

  test('event registration with duplicate and past-event protection', async () => {
    const reg = { fullName: 'Meena Test', email: email('evt'), phone: '9876543210', attendees: 2, ...human() };
    const before = (await json('/api/events/community-health-camp')).body.data.spotsLeft;
    const ok = await post('/api/events/community-health-camp/register', reg);
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    const dup = await post('/api/events/community-health-camp/register', { ...reg, ...human() });
    assert.equal(dup.status, 409);
    const past = await post('/api/events/food-relief-drive/register', { ...reg, email: email('evt2'), ...human() });
    assert.equal(past.status, 400);
    const ev = await json('/api/events/community-health-camp');
    assert.equal(ev.body.data.spotsLeft, before - 2);
  });

  test('non-JSON bodies (e.g. file uploads) are refused', async () => {
    const r = await fetch(`${base}/api/contact`, { method: 'POST', body: new FormData() });
    assert.equal(r.status, 415);
  });
});
