const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';
const H = { 'User-Agent': UA, Referer: 'https://www.bilibili.com/' };


// 412 thường do thiếu cookie buvid; lấy cookie khách, hoặc dùng BILI_COOKIE (env) nếu có
// shortcut: cache theo instance, hết hạn thì cold start tự lấy lại
let guest = '';
async function getCookie() {
  if (process.env.BILI_COOKIE) return process.env.BILI_COOKIE;
  if (guest) return guest;
  try {
    const j = await (await fetch('https://api.bilibili.com/x/frontend/finger/spi', { headers: H })).json();
    guest = `buvid3=${j.data.b_3}; buvid4=${j.data.b_4}`;
  } catch {}
  return guest;
}

// bilibili hay trả trang HTML (chặn IP) thay vì JSON; báo rõ để biết đường sửa
async function getJson(url) {
  const r = await fetch(url, { headers: { ...H, Cookie: await getCookie() } });
  const t = await r.text();
  try { return JSON.parse(t); } catch { throw new Error(`bilibili trả HTTP ${r.status}, không phải JSON (nghi chặn IP): ${t.slice(0, 80)}`); }
}

const cleanBiliUrl = (s) => {
  const t = String(s || '').trim();
  const m = t.match(/https?:\/\/(?:[\w-]+\.)*(?:bilibili\.com|b23\.tv)(?:\/[A-Za-z0-9\-._~:/?#@!$&'*+,;=%]*)?/i);
  if (m) return m[0].replace(/[.,;:!?]+$/, '');
  const m2 = t.match(/(?:[\w-]+\.)*(?:bilibili\.com|b23\.tv)\/[A-Za-z0-9\-._~:/?#@!$&'*+,;=%]+/i);
  return m2 ? 'https://' + m2[0].replace(/[.,;:!?]+$/, '') : t;
};
const parseBvid = s => (String(s).match(/BV[0-9A-Za-z]{10}/) || [])[0];
console.assert(parseBvid('https://www.bilibili.com/video/BV1xx411c7mD?p=1') === 'BV1xx411c7mD');
console.assert(cleanBiliUrl('【修仙时遇到心魔了怎么办？-bilibili】 https://b23.tv/JMbsHBr') === 'https://b23.tv/JMbsHBr');

module.exports = async (req, res) => {
  try {
    let link = cleanBiliUrl(req.query.url);
    if (/b23\.tv/i.test(link)) link = (await fetch(link, { headers: H, redirect: 'follow' })).url; // link rút gọn
    const bvid = parseBvid(link);
    if (!bvid) return res.status(400).json({ error: 'Link bilibili sai (cần BV...)' });

    const info = await getJson(`https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`);
    if (info.code !== 0) return res.status(502).json({ error: `bilibili: ${info.message}` });
    const { title, pic, duration, cid } = info.data;

    const play = await getJson(`https://api.bilibili.com/x/player/playurl?bvid=${bvid}&cid=${cid}&qn=64&fnval=0&fnver=0&fourk=0&platform=html5&high_quality=1`);
    const src = play.data && play.data.durl && play.data.durl[0] && play.data.durl[0].url;
    if (play.code !== 0 || !src) return res.status(502).json({ error: `bilibili: ${play.message || 'không lấy được video'}` });

    res.json({ title, cover: pic, duration, videoUrl: '/api/proxy?u=' + encodeURIComponent(src) });
  } catch (e) {
    res.status(500).json({ error: 'Lỗi server: ' + e.message });
  }
};