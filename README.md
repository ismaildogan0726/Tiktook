# Yılbaşı Geri Sayımı · Telefondan TikTok canlı yayını

Bu klasör oyunu ve TikTok yayınını oyuna bağlayan küçük sunucuyu içerir.
Sunucuyu bir kez internete koyarsın, sonra her şeyi telefondan yaparsın.

## Dosyalar
- `index.html`: oyun (telefonda açılan sayfa)
- `server.js`: TikTok yayınındaki yorum, beğeni ve hediyeleri okuyup oyuna gönderen sunucu
- `package.json`, `manifest.json`: kurulum dosyaları

## 1. Dosyaları GitHub'a yükle (bir kez)
1. github.com'da ücretsiz hesap aç.
2. Sağ üstte **+ → New repository**. Ad: `yilbasi-geri-sayimi`. **Create repository**.
3. **uploading an existing file** bağlantısına dokun, bu klasördeki 5 dosyayı seç ve yükle.
   (Telefonda zip dosyasını önce Dosyalar uygulamasında aç.)
4. **Commit changes**.

## 2. Sunucuyu Render'da aç (bir kez)
1. render.com'a gir, **GitHub ile giriş** yap.
2. **New → Web Service**, `yilbasi-geri-sayimi` deposunu seç.
3. Ayarlar:
   - Language / Runtime: **Node**
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance Type: **Free**
4. İsteğe bağlı: **Environment** bölümüne `KANAL` = TikTok kullanıcı adın (sadece senin yayınına bağlanır).
5. **Create Web Service**. Birkaç dakika sonra sana `https://...onrender.com` gibi bir adres verilir.

## 3. Her yayında
1. Telefonda Render adresini aç. Ücretsiz plan uyuyorsa açılması bir dakika kadar sürebilir; yayından birkaç dakika önce aç.
2. İlk sefer: kullanıcı adına `deneme` yazıp **Yayın ekranını aç**: sahte izleyiciler gelir, her şeyin çalıştığını görürsün. Sol alttaki ⚙ ile geri dön.
3. **Hediye ayarları** bölümünden etkileri ayarla (ayarlar telefonda saklanır).
4. Kullanıcı adını yaz, **Yayın ekranını aç**. Sağ üstte **Bekleniyor** yazar.
5. Telefonda **Rahatsız Etme**'yi aç, TikTok'a geç: **+ → CANLI → Mobil oyun / Ekran paylaşımı** ile yayını başlat, sonra oyun sayfasına geri dön.
6. Yayın açılınca sağ üstteki etiket **Canlı** olur ve izleyicilerin yorumları, beğenileri ve hediyeleri ekrana düşer.

İpucu: iPhone'da Safari'de **Paylaş → Ana Ekrana Ekle** dersen oyun adres çubuğu olmadan tam ekran açılır.
Android'de Chrome'da sayfa zaten tam ekrana geçer.

## Hediyeler nasıl eşlenir
- Her hediyenin jeton değeri etkiyi belirler (varsayılan: 1+ süs, 10+ paket, 100+ havai fişek, 300+ kızak, 500+ yıldız, 1000+ geri sayım şovu).
- **Hediye adına göre** bölümünde bir hediyeyi adıyla bir etkiye bağlayabilirsin (ör. `Rose` → Havai fişek). Ad eşleşirse jeton değerine bakılmaz.
- TikTok bazen hediyenin jeton değerini göndermeyebilir. Böyle bir hediye en küçük etkiye düşerse onu adıyla eşle.

## Sorun giderme
- **Bekleniyor'da kalıyor:** TikTok'ta yayın gerçekten açık mı, kullanıcı adı doğru mu (@ olmadan) kontrol et.
- **"Bağlanamadı" yazıyor:** Bağlantı resmî olmayan bir kütüphaneyle (tiktok-live-connector) ve Euler Stream'in ücretsiz sınırlarıyla çalışır. Sınır dolduysa biraz bekle. Euler Stream'den ücretsiz anahtar alıp Render'da `EULER_API_KEY` olarak eklersen sınır artar.
- **Hiç olay gelmiyor:** TikTok kütüphaneyi bir güncellemeyle bozmuş olabilir. Render'da **Manual Deploy → Clear build cache & deploy** ile yeniden kur; düzelmezse `package.json`daki `tiktok-live-connector` sürümünü güncelle.
- **Dilek fenerleri:** "dilek:" ile başlayan yorumlar ekranda görünür. Basit bir küfür filtresi var ama her şeyi yakalamaz.
