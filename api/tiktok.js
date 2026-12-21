const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';

module.exports = async (req, res) => {
  const url = String(req.query.url || '');
  if (!/^https?:\/\/([\w-]+\.)*tiktok\.com\//.test(url)) return res.status(400).json({ error: 'Link tiktok sai' });
  try {
    // API không chính thức của tikwm, giới hạn ~1 request/giây
    const r = await fetch('https://www.tikwm.com/api/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
      body: new URLSearchParams({ url, hd: '0' }),
    });
    const t = await r.text();
    let j;
    try { j = JSON.parse(t); } catch {
      return res.status(502).json({ error: `tikwm trả HTTP ${r.status}, không phải JSON${t ? ': ' + t.slice(0, 80) : ' (body rỗng)'}` });
    }
    if (j.code !== 0) return res.status(502).json({ error: 'tikwm: ' + (j.msg || 'lỗi') });
    const d = j.data, m = d.music_info || {};
    let music = d.music || m.play;
    if (!music) return res.status(502).json({ error: 'Không tìm thấy nhạc' });
    if (music.startsWith('/')) music = 'https://www.tikwm.com' + music;
    res.json({ title: m.title || d.title, duration: m.duration, cover: m.cover, audioUrl: '/api/proxy?u=' + encodeURIComponent(music) });
  } catch (e) {
    res.status(500).json({ error: 'Lỗi server: ' + e.message });
  }
};
