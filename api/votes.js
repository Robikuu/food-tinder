const KEY = 'foodtinder_votes';

async function redisCommand(command) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error('Upstash Redis nu este conectat la proiectul Vercel (lipsesc variabilele de mediu).');
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Upstash error (${response.status}): ${text}`);
  }

  return response.json();
}

module.exports = async function handler(req, res) {
  // Oprește Safari/browserul să facă cache la voturi
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  try {
    // GET -> citește toate voturile
    if (req.method === 'GET') {
      const data = await redisCommand(['HGETALL', KEY]);
      const arr = Array.isArray(data.result) ? data.result : [];
      const votes = {};

      for (let i = 0; i < arr.length; i += 2) {
        votes[arr[i]] = arr[i + 1] === 'true';
      }

      return res.status(200).json(votes);
    }

    // POST -> salvează un vot (true / false)
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { placeId, liked } = body || {};

      if (typeof placeId !== 'string' || typeof liked !== 'boolean') {
        return res.status(400).json({ error: 'Date invalide.' });
      }

      await redisCommand(['HSET', KEY, placeId, String(liked)]);
      return res.status(200).json({ ok: true, placeId, liked });
    }

    // DELETE -> resetează toate voturile
    if (req.method === 'DELETE') {
      await redisCommand(['DEL', KEY]);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};