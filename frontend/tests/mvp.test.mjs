import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const FRONTEND_DIR = path.resolve(import.meta.dirname, '..');
const req = createRequire(path.join(FRONTEND_DIR, 'package.json'));

test('upgraded security dependencies are preserved', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(FRONTEND_DIR, 'package.json'), 'utf8'));
  assert.match(pkg.dependencies.jspdf, /^\^?4\./);
  assert.match(pkg.dependencies['react-router-dom'], /^\^?7\./);
  assert.match(pkg.dependencies.zod, /^\^?4\./);
  assert.match(pkg.dependencies['@hookform/resolvers'], /^\^?7\./);
});

test('no active page or context imports mock auth or mock datasets', () => {
  const activeDirs = [
    path.join(FRONTEND_DIR, 'src', 'pages', 'auth'),
    path.join(FRONTEND_DIR, 'src', 'pages', 'admin'),
    path.join(FRONTEND_DIR, 'src', 'pages', 'candidate'),
    path.join(FRONTEND_DIR, 'src', 'pages', 'recruiter'),
    path.join(FRONTEND_DIR, 'src', 'routes'),
    path.join(FRONTEND_DIR, 'src', 'components', 'navigation'),
    path.join(FRONTEND_DIR, 'src', 'components', 'settings'),
  ];
  const forbidden = /(mockAuthService|useAppData|AppDataContext|data\/mock|fileStore)/;
  for (const dir of activeDirs) {
    for (const file of fs.readdirSync(dir)) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const content = fs.readFileSync(path.join(dir, file), 'utf8');
      assert.equal(forbidden.test(content), false, `Forbidden mock reference in ${path.join(dir, file)}`);
    }
  }
  const authCtx = fs.readFileSync(path.join(FRONTEND_DIR, 'src', 'context', 'AuthContext.tsx'), 'utf8');
  assert.equal(/mockLogin|demoSignInAs|yogyata_demo_user/.test(authCtx), false);
});

test('zod v4 + zodResolver validation matches login and password-change rules', async () => {
  const { z } = await import(pathToFileURL(path.join(FRONTEND_DIR, 'node_modules', 'zod', 'index.js')).href);
  const { zodResolver } = await import(
    pathToFileURL(path.join(FRONTEND_DIR, 'node_modules', '@hookform', 'resolvers', 'zod', 'dist', 'zod.mjs')).href
  );
  const loginSchema = z.object({
    email: z.string().email('Enter a valid email address.'),
    password: z.string().min(1, 'Enter your password.'),
  });
  const resolver = zodResolver(loginSchema);
  const bad = await resolver({ email: 'not-an-email', password: '' }, {}, { fields: {}, shouldUseNativeValidation: false });
  assert.equal(bad.errors.email?.message, 'Enter a valid email address.');
  assert.equal(bad.errors.password?.message, 'Enter your password.');
  const good = await resolver({ email: 'admin@yogyata.local', password: 'Secret!' }, {}, { fields: {}, shouldUseNativeValidation: false });
  assert.deepEqual(good.errors, {});
});

test('react-router-dom v7 resolves /admin, /candidate, and /recruiter routes', () => {
  const rrd = req('react-router-dom');
  const routes = [
    { path: '/admin/*', children: [{ path: 'dashboard' }, { path: 'recruiters' }, { path: 'users' }] },
    { path: '/candidate/*', children: [{ path: 'jobs/:id' }, { path: 'interviews' }] },
    { path: '/recruiter/*', children: [{ path: 'interviews' }, { path: 'jobs/:id/edit' }] },
  ];
  assert.equal(rrd.matchRoutes(routes, '/admin/recruiters')?.length, 2);
  assert.equal(rrd.matchRoutes(routes, '/recruiter/interviews')?.length, 2);
  assert.equal(rrd.matchRoutes(routes, '/candidate/jobs/abc-123')?.[1]?.params?.id, 'abc-123');
});

test('jspdf v4 generates valid A4 PDF offer document', () => {
  const { jsPDF } = req('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.text('Offer of Employment', 48, 72);
  const bytes = Buffer.from(doc.output('arraybuffer'));
  assert.equal(bytes.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(bytes.length > 500);
});

test('deployment files exist (vercel.json and .env.example)', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(FRONTEND_DIR, 'vercel.json'), 'utf8'));
  assert.ok(Array.isArray(vercel.rewrites) && vercel.rewrites.length >= 1);
  const envEx = fs.readFileSync(path.join(FRONTEND_DIR, '.env.example'), 'utf8');
  assert.match(envEx, /VITE_API_BASE_URL=/);
});
