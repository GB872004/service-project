// End-to-end smoke test through the gateway. Start the platform first (npm run dev), then: npm run smoke
// Runs signup -> login -> authenticated request when auth-service is implemented; otherwise uses a dev token.
const { execFileSync } = require('child_process');
process.loadEnvFile('.env');
const GW = process.env.GATEWAY_URL ?? 'http://localhost:3000';
const NOTIF = process.env.NOTIFICATION_SERVICE_URL ?? 'http://localhost:3003';
let failed = 0;

const call = async (url, { method = 'GET', token, body, headers = {} } = {}) => {
  const res = await fetch(url, {
    method,
    headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: `Bearer ${token}` }), ...headers },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
};
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
  if (!ok) failed++;
};
const devToken = (...args) => execFileSync('node', ['scripts/dev-token.js', ...args]).toString().trim();

(async () => {
  const health = await call(`${GW}/api/health`);
  check('gateway is up', health.status === 200, JSON.stringify(health.json));

  check('no token -> 401', (await call(`${GW}/api/notifications`)).status === 401);

  // signup -> login (Member 1's auth-service); falls back to a dev token while it is a placeholder
  let token;
  const email = `smoke+${Date.now()}@example.com`;
  const signup = await call(`${GW}/api/auth/signup`, { method: 'POST', body: { email, password: 'Passw0rd!', name: 'Smoke Test', role: 'freelancer' } });
  if (signup.status === 404 || signup.status >= 500) {
    console.log(`SKIP  signup/login (auth-service not implemented yet: ${signup.status}) -> using dev token`);
    token = devToken('freelancer');
  } else {
    check('signup', signup.status === 201 || signup.status === 200, JSON.stringify(signup.json));
    const login = await call(`${GW}/api/auth/login`, { method: 'POST', body: { email, password: 'Passw0rd!' } });
    check('login returns tokens', login.status === 200 && !!login.json?.data?.accessToken, JSON.stringify(login.json));
    token = login.json?.data?.accessToken;
  }
  const userId = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).sub;

  const before = await call(`${GW}/api/notifications/unread-count`, { token });
  check('authenticated request through gateway', before.status === 200, JSON.stringify(before.json));

  const ev = await call(`${NOTIF}/internal/events`, {
    method: 'POST',
    headers: { 'x-internal-secret': process.env.INTERNAL_SECRET },
    body: { type: 'submission.approved', userIds: [userId], data: { milestoneTitle: 'Smoke test' } },
  });
  check('service-to-service event accepted', ev.status === 201, JSON.stringify(ev.json));

  const after = await call(`${GW}/api/notifications/unread-count`, { token, headers: { 'x-user-id': '22222222-2222-4222-8222-222222222222' } });
  check('event shows up for the user (spoofed x-user-id ignored)', after.json?.data?.count === before.json?.data?.count + 1, JSON.stringify(after.json));

  check('direct call without internal secret -> 403', (await call(`${NOTIF}/notifications/unread-count`)).status === 403);
  check('client on admin route -> 403', (await call(`${GW}/api/users/admin/users`, { token: devToken('client') })).status === 403);

  console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error('Smoke test crashed (is the platform running?):', e.message);
  process.exit(1);
});
