// The gateway sends no CORS headers, so the dev server forwards /api to it.
// Point it elsewhere with GATEWAY_URL. The demo server is http://localhost:8090.
const target = process.env.GATEWAY_URL ?? 'http://localhost:8080';

export default { '/api': { target, changeOrigin: true } };
