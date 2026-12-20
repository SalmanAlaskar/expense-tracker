// Cloudflare Worker entry: /api/sync goes to the sync API; everything else is the app's static files.
import { onRequestGet, onRequestPost } from './functions/api/sync.js';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/sync') {
      if (request.method === 'GET') return onRequestGet({ request, env });
      if (request.method === 'POST') return onRequestPost({ request, env });
      return new Response('Method not allowed', { status: 405 });
    }
    return env.ASSETS.fetch(request);
  }
};
