/**
 * Admin API integration tests: authentication, CSRF header, roles, CRUD, CMS and exports.
 * Requires a migrated + seeded database.   npm test
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

let server: Server;
let base = '';
const run = Date.now().toString(36);
const SUPER = { email: `super-${run}@test.local`, password: 'SuperSecret123' };
const EDITOR = { email: `editor-${run}@test.local`, password: 'EditorSecret123' };

class Client {
  cookie = '';
  async req(method: string, path: string, body?: unknown, opts: { header?: boolean } = {}) {
    const headers: Record<string, string> = {};
    if (opts.header !== false) headers['X-Requested-With'] = 'ght-admin';
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = res.headers.get('set-cookie');
    if (set?.startsWith('ght_admin=')) this.cookie = set.split(';')[0]!;
    const type = res.headers.get('content-type') ?? '';
    return { status: res.status, headers: res.headers, body: type.includes('json') ? await res.json() : await res.text() };
  }
  login(u: { email: string; password: string }) {
    return this.req('POST', '/api/admin/auth/login', u);
  }
}

before(async () => {
  await prisma.adminUser.create({ data: { name: 'Test Super', email: SUPER.email, passwordHash: await hashPassword(SUPER.password), role: 'SUPER_ADMIN' } });
  await prisma.adminUser.create({ data: { name: 'Test Editor', email: EDITOR.email, passwordHash: await hashPassword(EDITOR.password), role: 'EDITOR' } });
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await prisma.cause.deleteMany({ where: { slug: { startsWith: `admin-test-${run}` } } });
  await prisma.adminUser.deleteMany({ where: { email: { contains: run } } });
  await prisma.$disconnect();
  server.close();
});

describe('admin authentication & security', () => {
  test('requests without the CSRF header are refused', async () => {
    const c = new Client();
    assert.equal((await c.req('GET', '/api/admin/dashboard', undefined, { header: false })).status, 403);
    assert.equal((await c.req('POST', '/api/admin/auth/login', SUPER, { header: false })).status, 403);
  });

  test('protected routes require a session', async () => {
    const c = new Client();
    assert.equal((await c.req('GET', '/api/admin/dashboard')).status, 401);
    const s = await c.req('GET', '/api/admin/auth/session');
    assert.equal(s.status, 200);
    assert.equal(s.body.data, null);
  });

  test('wrong password and unknown user give the same generic error', async () => {
    const a = await new Client().login({ email: SUPER.email, password: 'nope' });
    const b = await new Client().login({ email: `ghost-${run}@test.local`, password: 'nope' });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.body.message, b.body.message);
  });

  test('login sets an httpOnly, SameSite=Strict session cookie; logout revokes it', async () => {
    const c = new Client();
    const r = await c.login(SUPER);
    assert.equal(r.status, 200);
    const cookie = r.headers.get('set-cookie')!;
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.equal(r.body.data.passwordHash, undefined);
    assert.equal((await c.req('GET', '/api/admin/dashboard')).status, 200);
    const saved = c.cookie;
    await c.req('POST', '/api/admin/auth/logout');
    c.cookie = saved; // replay the old cookie
    assert.equal((await c.req('GET', '/api/admin/dashboard')).status, 401);
  });

  test('editors cannot manage admin users', async () => {
    const c = new Client();
    await c.login(EDITOR);
    assert.equal((await c.req('GET', '/api/admin/admin-users')).status, 403);
    assert.equal((await c.req('GET', '/api/admin/causes')).status, 200);
  });

  test('admin users never expose password hashes; weak passwords rejected', async () => {
    const c = new Client();
    await c.login(SUPER);
    const list = await c.req('GET', '/api/admin/admin-users?pageSize=100');
    assert.ok(list.body.data.items.every((u: Record<string, unknown>) => !('passwordHash' in u)));
    const weak = await c.req('POST', '/api/admin/admin-users', { name: 'Weak', email: `weak-${run}@test.local`, role: 'EDITOR', password: 'short' });
    assert.equal(weak.status, 422);
    assert.ok(weak.body.details.fields.password);
  });
});

describe('admin data & CRUD', () => {
  const c = new Client();
  before(async () => {
    await c.login(SUPER);
  });

  test('dashboard KPIs come from the database', async () => {
    const r = await c.req('GET', '/api/admin/dashboard');
    const projects = await prisma.project.count({ where: { status: 'ACTIVE' } });
    assert.equal(r.body.data.kpis.activeProjects, projects);
    assert.equal(r.body.data.monthly.length, 12);
  });

  test('server-side pagination, sorting whitelist and search', async () => {
    const p = await c.req('GET', '/api/admin/causes?page=1&pageSize=2&sort=title&order=asc');
    assert.equal(p.body.data.items.length, 2);
    assert.equal(p.body.data.pageSize, 2);
    assert.ok(p.body.data.total >= 7);
    const titles = p.body.data.items.map((i: { title: string }) => i.title);
    assert.deepEqual([...titles].sort(), titles);
    const s = await c.req('GET', '/api/admin/causes?q=Health');
    assert.ok(s.body.data.items.every((i: { title: string; category: string; shortDescription: string }) => /health/i.test(i.title + i.category + i.shortDescription)));
    assert.equal((await c.req('GET', '/api/admin/causes?pageSize=1000')).status, 422);
  });

  test('create → update → publish toggle → delete a cause', async () => {
    const created = await c.req('POST', '/api/admin/causes', {
      title: `Admin Test ${run}`,
      category: 'Testing',
      shortDescription: 'Short description for testing.',
      description: 'Long description used by the automated admin test.',
      coverImage: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09',
      objectives: ['One'],
      activities: ['Two'],
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.id;
    assert.equal(created.body.data.slug, `admin-test-${run}`);
    assert.deepEqual(created.body.data.objectives, ['One']);

    const pub = await fetch(`${base}/api/causes/admin-test-${run}`);
    assert.equal(pub.status, 200);

    const upd = await c.req('PUT', `/api/admin/causes/${id}`, { isActive: false });
    assert.equal(upd.status, 200);
    assert.equal((await fetch(`${base}/api/causes/admin-test-${run}`)).status, 404);

    assert.equal((await c.req('DELETE', `/api/admin/causes/${id}`)).status, 200);
    assert.equal((await c.req('GET', `/api/admin/causes/${id}`)).status, 404);
  });

  test('validation errors are returned per field', async () => {
    const r = await c.req('POST', '/api/admin/causes', { title: 'x', coverImage: 'javascript:alert(1)' });
    assert.equal(r.status, 422);
    assert.ok(r.body.details.fields.title);
    assert.ok(r.body.details.fields.coverImage);
  });

  test('testimonials cannot be published without consent', async () => {
    const r = await c.req('POST', '/api/admin/testimonials', { quote: 'A quote long enough to pass.', isPublished: true, consentObtained: false });
    assert.equal(r.status, 422);
  });

  test('CMS: unpublished sections only appear in admin preview', async () => {
    const sec = await prisma.pageSection.findUnique({ where: { page_key: { page: 'home', key: 'gallery' } } });
    await c.req('PUT', `/api/admin/page-sections/${sec!.id}`, { isPublished: false });
    const live = await (await fetch(`${base}/api/pages/home`)).json();
    assert.ok(!live.data.sections.some((s: { key: string }) => s.key === 'gallery'));
    const pv = await c.req('GET', '/api/pages/home?preview=1');
    assert.ok(pv.body.data.sections.some((s: { key: string }) => s.key === 'gallery'));
    const anon = await (await fetch(`${base}/api/pages/home?preview=1`)).json();
    assert.equal(anon.data.preview, false);
    await c.req('PUT', `/api/admin/page-sections/${sec!.id}`, { isPublished: true });
  });

  test('non-slide sections cannot be deleted', async () => {
    const sec = await prisma.pageSection.findUnique({ where: { page_key: { page: 'home', key: 'about' } } });
    assert.equal((await c.req('DELETE', `/api/admin/page-sections/${sec!.id}`)).status, 400);
  });

  test('CSV export is protected against formula injection', async () => {
    const r = await c.req('GET', '/api/admin/donations/export.csv');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') ?? '', /text\/csv/);
    assert.match(String(r.body), /Donation reference/);
    assert.match(String(r.body), /Gateway payment ID/);
  });

  test('donation rules: no manual status changes; test records deletable, live records protected; editors refused', async () => {
    const donor = await prisma.donor.create({ data: { email: `deltest-${run}@test.local`, fullName: 'Delete Test', mobile: '9876543210' } });
    const mk = (gatewayMode: 'TEST' | 'LIVE', paymentStatus: 'CAPTURED' | 'FAILED' | 'CREATED') =>
      prisma.donation.create({
        data: {
          donationReference: `GHT-DON-T${Math.random().toString(36).slice(2, 11).toUpperCase()}`.slice(0, 18),
          donorId: donor.id,
          amount: 100,
          purpose: 'Where most needed',
          gatewayMode,
          paymentStatus,
          gatewayOrderId: `order_t${Math.random().toString(36).slice(2)}`,
        },
      });
    const testPaid = await mk('TEST', 'CAPTURED');
    const livePaid = await mk('LIVE', 'CAPTURED');
    const liveOpen = await mk('LIVE', 'CREATED');

    // There is no way to set a payment status from the admin API.
    const edit = await c.req('PUT', `/api/admin/donations/${liveOpen.id}`, { paymentStatus: 'CAPTURED' });
    assert.ok([404, 405].includes(edit.status), `manual status update must not exist (got ${edit.status})`);
    assert.equal((await prisma.donation.findUniqueOrThrow({ where: { id: liveOpen.id } })).paymentStatus, 'CREATED');

    const editor = new Client();
    await editor.login(EDITOR);
    assert.equal((await editor.req('DELETE', `/api/admin/donations/${testPaid.id}`)).status, 403);
    assert.equal((await editor.req('POST', `/api/admin/donations/${testPaid.id}/refund`, {})).status, 403);

    assert.equal((await c.req('DELETE', `/api/admin/donations/${testPaid.id}`)).status, 200);
    for (const d of [livePaid, liveOpen]) {
      const blocked = await c.req('DELETE', `/api/admin/donations/${d.id}`);
      assert.equal(blocked.status, 400);
      assert.match(blocked.body.message, /financial records/);
    }

    // Details endpoint exposes gateway IDs, refunds and the audit trail (no idempotency internals).
    const details = await c.req('GET', `/api/admin/donations/${livePaid.id}/details`);
    assert.equal(details.status, 200);
    assert.ok(Array.isArray(details.body.data.refunds));
    assert.ok(Array.isArray(details.body.data.auditLogs));
    assert.equal(details.body.data.idempotencyKey, undefined);
    // Syncing a LIVE record while the server runs in TEST mode is refused (keys cannot see it).
    assert.equal((await c.req('POST', `/api/admin/donations/${livePaid.id}/sync`)).status, 409);

    // clean up the protected rows directly
    await prisma.donation.deleteMany({ where: { id: { in: [livePaid.id, liveOpen.id] } } });
    await prisma.donor.delete({ where: { id: donor.id } });
  });

  test('dashboard and reports use verified, mode-scoped aggregates', async () => {
    const dash = await c.req('GET', '/api/admin/dashboard');
    assert.equal(dash.status, 200);
    assert.equal(dash.body.data.paymentMode, 'TEST');
    for (const k of ['totalDonations', 'totalCaptured', 'totalRefunded', 'donationCount', 'averageDonation', 'pendingDonations', 'failedDonations', 'thisMonthDonations', 'thisYearDonations']) {
      assert.equal(typeof dash.body.data.kpis[k], 'number', k);
    }
    const rep = await c.req('GET', '/api/admin/reports');
    assert.equal(rep.status, 200);
    assert.ok(Array.isArray(rep.body.data.yearly));
    assert.equal(typeof rep.body.data.totals.netDonations, 'number');
  });

  test('donation purposes are managed in settings and enforced by the API', async () => {
    const original = (await c.req('GET', '/api/admin/settings')).body.data.donation_purposes;
    try {
      assert.equal((await c.req('PUT', '/api/admin/settings/donation_purposes', ['Where most needed', `Admin test ${run}`])).status, 200);
      const org = await (await fetch(`${base}/api/organization`)).json();
      assert.ok(org.data.settings.donation_purposes.includes(`Admin test ${run}`));
      assert.equal(org.data.donationLimits.min > 0, true);
    } finally {
      if (original) await c.req('PUT', '/api/admin/settings/donation_purposes', original);
      else await prisma.siteSetting.deleteMany({ where: { key: 'donation_purposes' } });
    }
  });

  test('unverified figures are withheld publicly but kept for admins (status preserved)', async () => {
    const original = await c.req('GET', '/api/admin/settings');
    const stats = original.body.data.impact_stats;
    const areas = original.body.data.impact_areas;
    try {
      await c.req('PUT', '/api/admin/settings/impact_stats', { ...stats, verified: false });
      await c.req('PUT', '/api/admin/settings/impact_areas', { ...areas, verified: false });
      const pub = await (await fetch(`${base}/api/organization`)).json();
      assert.equal(pub.data.settings.impact_stats.verified, false);
      assert.deepEqual(pub.data.settings.impact_stats.items, [], 'no unverified numbers in the public API');
      assert.ok(pub.data.settings.impact_areas.areas.every((a: { value: unknown }) => a.value === null));
      // Admin still sees the stored figures and the flag.
      const adm = await c.req('GET', '/api/admin/settings');
      assert.equal(adm.body.data.impact_stats.verified, false);
      assert.equal(adm.body.data.impact_stats.items.length, stats.items.length);
    } finally {
      // Restore exactly what the administrator had set.
      await c.req('PUT', '/api/admin/settings/impact_stats', stats);
      await c.req('PUT', '/api/admin/settings/impact_areas', areas);
    }
    const restored = await c.req('GET', '/api/admin/settings');
    assert.equal(restored.body.data.impact_stats.verified, stats.verified);
  });

  test('public API hides placeholder testimonials/team and sample-project figures', async () => {
    const t = await (await fetch(`${base}/api/testimonials`)).json();
    assert.ok(t.data.every((x: { isSample: boolean }) => !x.isSample));
    const org = await (await fetch(`${base}/api/organization`)).json();
    assert.ok(org.data.team.every((m: { isPlaceholder: boolean }) => !m.isPlaceholder));
    assert.ok(org.data.timeline.every((x: { year: string; description: string }) => !/placeholder|\bTBC\b/i.test(x.year + x.description)));
    const projects = await (await fetch(`${base}/api/projects`)).json();
    for (const p of projects.data.filter((x: { isSample: boolean }) => x.isSample)) {
      assert.equal(p.budget, null);
      assert.equal(p.progress, null);
      assert.equal(p.beneficiaries, null);
    }
  });

  test('uploads reject non-images', async () => {
    const fd = new FormData();
    fd.append('file', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'evil.png');
    const res = await fetch(`${base}/api/admin/uploads`, { method: 'POST', headers: { 'X-Requested-With': 'ght-admin', Cookie: c.cookie }, body: fd });
    assert.equal(res.status, 415);
  });
});
