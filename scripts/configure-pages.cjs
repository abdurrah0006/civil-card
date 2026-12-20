const fs = require('node:fs');
const api = process.env.API_ORIGIN?.trim();
if (api) {
  const endpoint = new URL(api);
  if (endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.onrender.com') || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== '/') throw Error('API_ORIGIN must be the public HTTPS Render origin');
  const file = 'frontend/demo-api.js';
  fs.writeFileSync(file, fs.readFileSync(file,'utf8').replace('const endpoint = "";', 'const endpoint = '+JSON.stringify(endpoint.origin)+';'));
}
