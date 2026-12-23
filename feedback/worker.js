// Public comments for the wiki, stored in D1: anyone on the site can post and read them.
const MAX_PER_HOUR = 120;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    const reply = (status) => new Response(null, { status, headers });

    if (origin !== env.ALLOWED_ORIGIN) return reply(403);
    if (request.method === 'OPTIONS') return reply(204);
    if (request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT id, created, item, stars, note FROM feedback ORDER BY id DESC LIMIT 200',
      ).all();
      return Response.json(results, { headers: { ...headers, 'Cache-Control': 'no-store' } });
    }
    if (request.method !== 'POST') return reply(405);

    const body = await request.text();
    if (body.length > 8000) return reply(413);

    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return reply(400);
    }
    const item = typeof data?.item === 'string' ? data.item : '';
    const note = typeof data?.note === 'string' ? data.note.trim() : '';
    const stars = Number.isInteger(data?.stars) ? data.stars : 0;
    if (!/^[\w:.-]{1,80}$/.test(item) || note.length > 2000 || stars < 0 || stars > 5 || (!note && !stars)) {
      return reply(400);
    }

    // A global hourly cap keeps a flood from filling the database, without storing anyone's IP.
    const { count } = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM feedback WHERE created > datetime('now', '-1 hour')",
    ).first();
    if (count >= MAX_PER_HOUR) return reply(429);

    await env.DB.prepare('INSERT INTO feedback (item, stars, note) VALUES (?, ?, ?)').bind(item, stars, note).run();
    return reply(204);
  },
};
