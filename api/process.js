export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { url } = req.body || {};
  if (!url || (!url.includes('x.com') && !url.includes('twitter.com'))) {
    return res.status(400).json({ error: 'Need an X/Twitter status URL' });
  }

  try {
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      redirect: 'follow'
    });
    const html = await resp.text();

    const ogTitle = (html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i) || [])[1] || '';
    const ogDesc = (html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) || [])[1] || '';
    const twTitle = (html.match(/<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']*)["']/i) || [])[1] || '';
    const twDesc = (html.match(/<meta[^>]+name=["']twitter:description["'][^>]+content=["']([^"']*)["']/i) || [])[1] || '';

    const parts = [ogTitle, ogDesc, twTitle, twDesc].map(s => s.replace(/&/g,'&').replace(/"/g,'"').replace(/&#39;/g,"'")).filter(Boolean);
    const caption = parts.join(' | ').trim() || 'No caption extracted from public page';

    let guessedTitle = null;
    const yearMatch = caption.match(/([A-Z][^(|\n]{2,60})\s*\((\d{4})\)/);
    if (yearMatch) guessedTitle = (yearMatch[1].trim() + ' (' + yearMatch[2] + ')').replace(/\s+/g,' ');
    else if (parts[0] && parts[0].length > 8 && parts[0].length < 100) guessedTitle = parts[0].split('|')[0].trim();

    return res.status(200).json({
      status: 'extracted',
      url,
      caption,
      guessedTitle,
      message: 'Extracted text from the public X page. Full film ID, UK Free/Paid, cinema and Notion row still require pasting the link into the Grok chat that runs the clip skill.',
      notes: 'Backend extraction only. For complete results paste this link into Grok chat.'
    });
  } catch (err) {
    return res.status(500).json({
      error: String(err.message || err),
      url,
      message: 'Could not fetch the X page (X often blocks automated requests). Paste the link into Grok chat for full processing.'
    });
  }
}
