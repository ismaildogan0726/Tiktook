// Yılbaşı Geri Sayımı · TikTok canlı yayın bağlantı sunucusu
// TikTok yayınındaki yorum, beğeni, hediye, takip ve paylaşımları okur,
// oyun sayfasına (index.html) WebSocket ile iletir.
import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { WebSocketServer } from 'ws';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';

const dir = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
// İstersen Render'da KANAL ortam değişkenine kendi kullanıcı adını yaz: sunucu sadece o yayına bağlanır.
const SABIT_KANAL = (process.env.KANAL || '').replace(/^@/, '').trim().toLowerCase();
const API_KEY = process.env.EULER_API_KEY || '';
const GECERLI = /^[a-z0-9._]{2,24}$/;

// Beklenmeyen bir hata sunucuyu kapatmasın: kaydet ve çalışmaya devam et.
process.on('uncaughtException', e => console.log('Beklenmeyen hata:', e && (e.stack || e.message || e)));
process.on('unhandledRejection', e => console.log('Yakalanmamış hata:', e && (e.stack || e.message || e)));

const app = express();
app.get('/', (_req, res) => res.sendFile(join(dir, 'index.html')));
app.get('/manifest.json', (_req, res) => res.sendFile(join(dir, 'manifest.json')));
app.get('/saglik', (_req, res) => res.type('text').send('ok'));

const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const odalar = new Map(); // kanal -> { istemciler, baglanti, zamanlayici, canli, durum }

function gonder(oda, mesaj) {
  const metin = JSON.stringify(mesaj);
  for (const ws of oda.istemciler) if (ws.readyState === 1) ws.send(metin);
}
function durum(oda, canli, msg) {
  oda.canli = canli; oda.durum = { t: 'status', live: canli, msg };
  gonder(oda, oda.durum);
}
function kisi(d) {
  const u = d.user || {};
  return { id: u.uniqueId || 'izleyici', name: String(u.nickname || u.uniqueId || 'izleyici').slice(0, 24) };
}

function baglan(kanal, oda) {
  clearTimeout(oda.zamanlayici);
  try { oda.baglanti && oda.baglanti.disconnect(); } catch {}
  // TikTok, sunucu şirketlerinden gelen "yayın açık mı" sorgusuna bazen yanlışlıkla "kapalı" diyor.
  // Bu yüzden ön kontrolü atlayıp doğrudan yayın odasına bağlanıyoruz.
  // Hediye listesini (resim ve jeton değeri) de çekmeyi dene; bu yüzden bağlanamazsa bir sonraki denemede kapat.
  const secenek = { fetchRoomInfoOnConnect: false, enableExtendedGiftInfo: oda.ekHediye !== false };
  if (API_KEY) secenek.signApiKey = API_KEY;
  let b;
  try { b = new TikTokLiveConnection(kanal, secenek); }
  catch (e) { durum(oda, false, 'Bağlanamadı: ' + String(e && e.message || e).slice(0, 90)); console.log(`[${kanal}] bağlantı kurulamadı:`, e); yenidenDene(kanal, oda); return; }
  oda.baglanti = b;
  // Kütüphanenin "error" olaylarını dinlemezsek Node sunucuyu kapatır.
  b.on('error', e => console.log(`[${kanal}] TikTok hatası:`, e && (e.message || e.info || e)));

  let ilk = true;
  const geldi = tur => { if (ilk) { ilk = false; console.log(`[${kanal}] ilk olay geldi (${tur}), bağlantı çalışıyor`); } };
  b.on(WebcastEvent.CHAT, d => geldi('yorum'));
  b.on(WebcastEvent.LIKE, d => geldi('beğeni'));
  b.on(WebcastEvent.GIFT, d => geldi('hediye'));
  b.on(WebcastEvent.CHAT, d => gonder(oda, { t: 'comment', user: kisi(d), text: String(d.comment || '').slice(0, 120) }));
  b.on(WebcastEvent.LIKE, d => gonder(oda, { t: 'like', user: kisi(d), n: Number(d.likeCount) || 1 }));
  b.on(WebcastEvent.GIFT, d => {
    const g = d.giftDetails || {};
    // Seri (kombo) hediyelerde seri bitene kadar bekle, sonra toplam adetle tek olay gönder.
    if (g.giftType === 1 && !d.repeatEnd) return;
    const ext = d.extendedGiftInfo || {};
    const jeton = Number(g.diamondCount ?? g.diamond_count ?? d.diamondCount ?? ext.diamond_count ?? ext.diamondCount ?? 0) || 0;
    const ilkUrl = o => o && (o.giftPictureUrl || (o.urlList && o.urlList[0]) || (o.url_list && o.url_list[0]) || (o.url && o.url[0]) || null);
    const resim = ilkUrl(g.giftImage) || ilkUrl(g.image) || ilkUrl(g.icon) || ilkUrl(ext.image) || ilkUrl(ext.icon) || d.giftPictureUrl || null;
    if (!oda.hediyeKaydi) { oda.hediyeKaydi = true; console.log(`[${kanal}] ilk hediye: ${g.giftName || ext.name} · jeton ${jeton} · resim ${resim ? 'var' : 'yok'} · alanlar: ${Object.keys(g).join(',')}`); }
    gonder(oda, { t: 'gift', user: kisi(d), gift: g.giftName || ext.name || 'Hediye', coins: jeton, count: Number(d.repeatCount) || 1, img: typeof resim === 'string' && /^https:\/\//.test(resim) ? resim : null });
  });
  b.on(WebcastEvent.FOLLOW, d => gonder(oda, { t: 'follow', user: kisi(d) }));
  b.on(WebcastEvent.SHARE, d => gonder(oda, { t: 'share', user: kisi(d) }));
  b.on(ControlEvent.DISCONNECTED, () => {
    if (oda.baglanti !== b) return;
    durum(oda, false, 'TikTok bağlantısı koptu, tekrar deneniyor');
    yenidenDene(kanal, oda);
  });

  durum(oda, false, 'TikTok yayınına bağlanılıyor');
  b.connect()
    .then(st => { if (oda.baglanti === b) durum(oda, true, 'Yayına bağlandı'); console.log(`[${kanal}] bağlandı, oda ${st && st.roomId}`); })
    .catch(err => {
      if (oda.baglanti !== b) return;
      if (oda.ekHediye !== false) { oda.ekHediye = false; console.log(`[${kanal}] hediye listesi alınamadı, onsuz tekrar deneniyor`); }
      const metin = String((err && (err.name + ' ' + err.message)) || err);
      const kapali = /offline|UserOffline|not.*live/i.test(metin);
      durum(oda, false, kapali ? 'Yayın kapalı. TikTok\'ta yayını açınca otomatik bağlanacak.' : 'Bağlanamadı: ' + metin.slice(0, 90));
      console.log(`[${kanal}] bağlanamadı: ${metin}`);
      yenidenDene(kanal, oda);
    });
}
function yenidenDene(kanal, oda) {
  clearTimeout(oda.zamanlayici);
  oda.zamanlayici = setTimeout(() => { if (oda.istemciler.size) baglan(kanal, oda); }, 20000);
}

/* "deneme" kanalı: TikTok'a bağlanmadan sahte izleyicilerle kurulumu dener */
const ADLAR = ['memo', 'elif', 'zeynep', 'baran', 'selin', 'yusuf', 'kubra', 'mert', 'buse', 'deniz'];
const HEDIYE = [['Rose', 1], ['Rose', 1], ['TikTok', 1], ['Finger Heart', 5], ['Donut', 30], ['Hat and Mustache', 99], ['Confetti', 100], ['Money Gun', 500], ['Galaxy', 1000]];
function deneme(oda) {
  durum(oda, true, 'Deneme modu: sahte izleyiciler');
  oda.zamanlayici = setInterval(() => {
    const ad = ADLAR[Math.floor(Math.random() * ADLAR.length)] + Math.floor(Math.random() * 30);
    const user = { id: ad, name: ad }, r = Math.random();
    if (r < .45) gonder(oda, { t: 'like', user, n: 5 + Math.floor(Math.random() * 15) });
    else if (r < .8) gonder(oda, { t: 'comment', user, text: Math.random() < .2 ? 'dilek: sağlıklı bir yıl' : 'merhaba' });
    else if (r < .98) { const [gift, coins] = HEDIYE[Math.floor(Math.random() * (Math.random() < .9 ? 5 : HEDIYE.length))]; gonder(oda, { t: 'gift', user, gift, coins, count: 1 + Math.floor(Math.random() * 3) }); }
    else gonder(oda, { t: 'follow', user });
  }, 350);
}

wss.on('connection', (ws, req) => {
  ws.on('error', e => console.log('Oyun bağlantı hatası:', e && e.message));
  const url = new URL(req.url, 'http://yerel');
  let kanal = (url.searchParams.get('kanal') || '').replace(/^@/, '').trim().toLowerCase();
  if (SABIT_KANAL && kanal !== 'deneme') kanal = SABIT_KANAL;
  console.log(`[${kanal || '?'}] oyun ekranı bağlandı`);
  if (!GECERLI.test(kanal)) { ws.send(JSON.stringify({ t: 'status', live: false, msg: 'Geçersiz kullanıcı adı' })); ws.close(); return; }

  let oda = odalar.get(kanal);
  if (!oda) {
    oda = { istemciler: new Set(), baglanti: null, zamanlayici: null, canli: false, durum: null };
    odalar.set(kanal, oda);
    oda.istemciler.add(ws);
    if (kanal === 'deneme') deneme(oda); else baglan(kanal, oda);
  } else {
    oda.istemciler.add(ws);
    if (oda.durum) ws.send(JSON.stringify(oda.durum));
  }

  ws.on('message', () => {}); // sayfanın canlı tutma mesajları
  ws.on('close', () => {
    oda.istemciler.delete(ws);
    if (oda.istemciler.size) return;
    clearTimeout(oda.zamanlayici); clearInterval(oda.zamanlayici);
    try { oda.baglanti && oda.baglanti.disconnect(); } catch {}
    odalar.delete(kanal);
  });
});

server.listen(PORT, () => console.log(`Sunucu hazır: http://localhost:${PORT}`));
