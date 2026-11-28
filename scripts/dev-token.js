// Makes a test access token, signed exactly like auth-service must sign them.
//   npm run dev-token -- client            (default user id 1111...; client demo id is 2222...)
//   npm run dev-token -- admin <userId>
// Use as: Authorization: Bearer <token>
const { sign } = require('jsonwebtoken');
process.loadEnvFile('.env');
const [role = 'client', sub = '11111111-1111-4111-8111-111111111111'] = process.argv.slice(2);
if (!['admin', 'client', 'freelancer'].includes(role)) throw new Error('role must be admin, client or freelancer');
console.log(sign({ sub, role }, process.env.JWT_ACCESS_SECRET, { algorithm: 'HS256', expiresIn: '12h' }));
