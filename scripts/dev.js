// Starts the whole platform without Docker:  npm run dev            (everything)
//                                            npm run dev -- gateway notification web   (only some)
// Needs a local PostgreSQL with the databases from infra/postgres/init.sql.
const { spawn, spawnSync } = require('child_process');
process.loadEnvFile('.env');

// name, workspace, port, database. New service => add a line (and its DB to init.sql).
const SERVICES = [
  ['gateway', 'services/api-gateway', 3000, null],
  ['auth', 'services/auth-service', 3001, 'auth_db'],
  ['user', 'services/user-service', 3002, 'user_db'],
  ['notification', 'services/notification-service', 3003, 'notification_db'],
  ['project', 'services/project-service', 3004, 'project_db'],
  ['milestone', 'services/milestone-service', 3005, 'milestone_db'],
  ['approval', 'services/approval-service', 3006, 'approval_db'],
  ['payment', 'services/payment-service', 3007, 'payment_db'],
  ['web', 'apps/web', 5173, null],
];
const { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_HOST = 'localhost:5432' } = process.env;
const only = process.argv.slice(2);
const chosen = only.length ? SERVICES.filter(([n]) => only.includes(n)) : SERVICES;
const COLORS = [31, 32, 33, 34, 35, 36, 91, 92, 93];

spawnSync('npm', ['run', 'build', '-w', 'packages/common'], { stdio: 'inherit', shell: true });

chosen.forEach(([name, ws, port, db], i) => {
  const env = { ...process.env, PORT: String(port), SERVICE_NAME: `${name}-service` };
  if (db) env.DATABASE_URL = `postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}/${db}`;
  if (db && require('fs').existsSync(`${ws}/prisma/migrations`)) {
    const r = spawnSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: ws, env, stdio: 'inherit', shell: true });
    if (r.status !== 0) { console.error(`[${name}] migrations failed - is PostgreSQL running?`); process.exit(1); }
  }
  const tag = `\x1b[${COLORS[i % COLORS.length]}m[${name}]\x1b[0m `;
  const child = spawn('npm', ['run', ws === 'apps/web' ? 'dev' : 'start:dev', '-w', ws], { env, shell: true });
  const out = (s) => (d) => s.write(d.toString().replace(/^(?=.)/gm, tag));
  child.stdout.on('data', out(process.stdout));
  child.stderr.on('data', out(process.stderr));
  child.on('exit', (code) => console.log(`${tag}exited (${code})`));
});
