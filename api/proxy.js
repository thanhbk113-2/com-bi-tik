const { Readable } = require('stream');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';
// shortcut: whitelist theo đuôi domain, đủ chặn SSRF; CDN mới thì thêm vào đây
const OK = ['bilivideo.com', 'bilivideo.cn', 'hdslb.com', 'akamaized.net', 'tikwm.com', 'tiktokcdn.com', 'tiktokcdn-us.com'];

module.exports = async (req, res) => {
  let u;
  try { u = new URL(req.query.u); } catch { return res.status(400).end('bad url'); }
  if (u.protocol !== 'https:' || !OK.some(d => u.hostname === d || u.hostname.endsWith('.' + d))) {
    return res.status(403).end('host not allowed');
  }
  // CDN bilibili bắt buộc Referer
  const referer = /tikwm|tiktok/.test(u.hostname) ? 'https://www.tikwm.com/' : 'https://www.bilibili.com/';
  const headers = { 'User-Agent': UA, Referer: referer };
  if (req.headers.range) headers.Range = req.headers.range; // cho phép tua video khi xem trước
  try {
    const r = await fetch(u, { headers });
    res.status(r.status);
    for (const k of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const v = r.headers.get(k);
      if (v) res.setHeader(k, v);
    }
    if (req.query.dl) {
      const raw = String(req.query.name || 'file').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim() || 'file';
      const ascii = raw.replace(/[^\w.-]/g, '_');
      res.setHeader('Content-Disposition', `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(raw)}`);
    }
    if (!r.body) return res.end();
    Readable.fromWeb(r.body).pipe(res); // stream, tránh giới hạn body 4.5MB
  } catch (e) {
    res.status(502).end('upstream error');
  }
};
