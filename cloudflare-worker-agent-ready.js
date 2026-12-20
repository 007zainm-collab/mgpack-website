/**
 * MG. Pack Agent-Ready Cloudflare Worker (drop-in for mgpack.com.au DNS proxy)
 * - Serves /index.md with Content-Type: text/markdown; charset=utf-8 when Accept includes text/markdown
 * - Emits RFC 8288 Link headers advertising /llms.txt, /index.md, and /.well-known/mcp/server-card.json
 */
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const accept = (request.headers.get('Accept') || '').toLowerCase();
    const isHome = url.pathname === '/' || url.pathname === '/index.html';
    const linkHeader = '</llms.txt>; rel="describedby"; type="text/plain", </index.md>; rel="alternate"; type="text/markdown", </.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"';

    if (isHome && accept.includes('text/markdown')) {
      const mdUrl = new URL('/index.md', url.origin);
      const mdRes = await fetch(mdUrl.toString(), { cf: { cacheTtl: 300 } });
      const headers = new Headers(mdRes.headers);
      headers.set('Content-Type', 'text/markdown; charset=utf-8');
      headers.set('Vary', 'Accept');
      headers.set('Link', linkHeader);
      return new Response(mdRes.body, { status: mdRes.status, headers });
    }

    const res = await fetch(request);
    if (isHome) {
      const headers = new Headers(res.headers);
      headers.set('Link', linkHeader);
      headers.append('Vary', 'Accept');
      return new Response(res.body, { status: res.status, headers });
    }
    return res;
  }
};