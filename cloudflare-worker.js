const allowedOrigins = new Set([
  'https://petrozoid.github.io',
  'http://127.0.0.1:8765',
  'http://localhost:8765'
]);
const allowedHosts = ['google.com', 'googleusercontent.com', 'googleapis.com', 'box.com', 'boxcloud.com', 'box.net', 'boxcdn.net', 'mediafire.com', 'mediafireusercontent.com', 'mfi.re'];
const MAX_BYTES = 100 * 1024 * 1024;
const allowedHost = host => allowedHosts.some(domain => host === domain || host.endsWith('.' + domain));

function reply(body, status, origin, extra = {}) {
  const headers = new Headers(extra);
  headers.set('Cache-Control', 'no-store');
  headers.set('Vary', 'Origin');
  if (allowedOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '86400');
  }
  return new Response(body, { status, headers });
}
function jsonError(message, status, origin) {
  return reply(JSON.stringify({ error: message }), status, origin, { 'Content-Type': 'application/json; charset=utf-8' });
}
function safeName(url) {
  let value = url.pathname.split('/').pop() || 'remote-vault.nutron';
  try { value = decodeURIComponent(value); } catch {}
  return /[<>:"/\\|?*\x00-\x1f]/.test(value) ? 'remote-vault.nutron' : value;
}
function mediafireDownload(html, base) {
  const anchors = html.match(/<a\b[^>]*>/gi) || [];
  for (const tag of anchors) {
    if (!/downloadbutton|download/i.test(tag)) continue;
    const match = tag.match(/\bhref\s*=\s*(["'])(.*?)\1/i);
    if (!match) continue;
    try {
      const target = new URL(match[2].replace(/&amp;/g, '&'), base);
      if (target.protocol === 'https:' && allowedHost(target.hostname)) return target;
    } catch {}
  }
  return null;
}
async function readSmallBody(request, limit) {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw Error('Request is too large.'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}
async function fetchVault(input) {
  let url = new URL(input);
  if (url.protocol !== 'https:' || !allowedHost(url.hostname)) throw Error('Use a public HTTPS link from Google Drive, Box, or MediaFire.');
  if (url.hostname === 'drive.google.com') {
    const id = url.pathname.match(/^\/file\/d\/([^/]+)/)?.[1] || url.searchParams.get('id');
    if (id) {
      url = new URL('https://drive.google.com/uc');
      url.searchParams.set('export', 'download');
      url.searchParams.set('id', id);
    }
  }
  if (url.hostname.endsWith('box.com') && /^\/s\//.test(url.pathname)) url.searchParams.set('download', '1');

  for (let attempt = 0; attempt < 6; attempt++) {
    if (url.protocol !== 'https:' || !allowedHost(url.hostname)) throw Error('The download redirected to an unsupported host.');
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(45000), headers: { 'User-Agent': 'Nutron cloud vault downloader' } });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw Error('The file host returned an invalid redirect.');
      url = new URL(location, url);
      continue;
    }
    if (!response.ok) throw Error(`The file host returned ${response.status}. Check that the share is public and the link is valid.`);
    const type = (response.headers.get('content-type') || '').toLowerCase();
    if (type.includes('text/html')) {
      const html = await response.text();
      if (html.length > 5 * 1024 * 1024) throw Error('The file host returned an oversized preview page.');
      const next = mediafireDownload(html, url.href);
      if (next) { url = next; continue; }
      throw Error('This link opened a preview page instead of the vault file. Make the share public, or download the file and use Launch local vault.');
    }
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared > MAX_BYTES) throw Error('Vault files must be 100 MB or smaller.');
    const name = safeName(url);
    const headers = new Headers({
      'Content-Type': 'application/vnd.nutron+json',
      'Content-Disposition': `attachment; filename="${name.replace(/["\\\r\n]/g, '_')}"`,
      'X-Content-Type-Options': 'nosniff'
    });
    if (response.headers.has('content-length')) headers.set('Content-Length', response.headers.get('content-length'));
    let total = 0;
    const body = response.body?.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        total += chunk.byteLength;
        if (total > MAX_BYTES) throw Error('Vault files must be 100 MB or smaller.');
        controller.enqueue(chunk);
      }
    }));
    if (!body) throw Error('The file host returned an empty response.');
    return { body, headers };
  }
  throw Error('The file host redirected too many times.');
}

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return reply(null, 204, origin);
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/download-vault') return jsonError('Use POST /download-vault.', 405, origin);
    if (!allowedOrigins.has(origin)) return jsonError('This app origin is not allowed.', 403, origin);
    try {
      const body = JSON.parse(await readSmallBody(request, 16000));
      if (typeof body.url !== 'string') throw Error('Enter a valid share or download URL.');
      const file = await fetchVault(body.url);
      return reply(file.body, 200, origin, file.headers);
    } catch (error) {
      return jsonError(error.message || 'Could not download that vault.', 400, origin);
    }
  }
};
