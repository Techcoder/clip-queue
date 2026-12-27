export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch(e) { body = {}; }
  }
  const { url } = body || {};
  if (!url || (!String(url).includes('x.com') && !String(url).includes('twitter.com'))) {
    return res.status(400).json({ error: 'Need an X/Twitter status URL', received: url });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ClipQueueBot/1.0; +https://clip-queue.vercel.app)',
        'Accept': 'text/html'
      },
      redirect: 'follow'
    });
    clearTimeout(timeout);
    const html = await resp.text();

    const getMeta = (prop) => {
      const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, 'i');
      const m = html.match(re);
      return m ? m[1].replace(/&/g,'&').replace(/"/g,'"').replace(/&#39;/g,"'") : '';
    };

    const ogTitle = getMeta('og:title');
    const ogDesc = getMeta('og:description');
    const twTitle = getMeta('twitter:title');
    const twDesc = getMeta('twitter:description');

    const parts = [ogTitle, ogDesc, twTitle, twDesc].filter(Boolean);
    const caption = parts.join(' | ').trim() || 'No caption found on public page';

    let guessedTitle = null;
    const yearMatch = caption.match(/([A-Z][^(|\n]{2,60}?)\s*\((\d{4})\)/);
    if (yearMatch) guessedTitle = (yearMatch[1].trim() + ' (' + yearMatch[2] + ')').replace(/\s+/g, ' ');
    else if (parts[0] && parts[0].length > 5 && parts[0].length < 120) {
      guessedTitle = parts[0].split('|')[0].trim();
    }

    return res.status(200).json({
      status: 'extracted',
      url,
      caption,
      guessedTitle,
      message: 'Extracted text from the public X page. Full film identification, UK Free/Paid lookup, cinema check and Notion save still require pasting the link into the Grok chat that runs the clip skill.',
      notes: 'Backend extraction only.'
    });
  } catch (err) {
    return res.status(500).json({
      error: String(err.message || err),
      url,
      message: 'Could not fetch the X page. X frequently blocks automated requests from servers. Paste the link into Grok chat for full processing by the clip skill.'
    });
  }
}
