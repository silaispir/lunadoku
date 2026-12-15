# 🌙 Lunadoku

Pembe, piksel ve ay temalı bir sudoku bulmaca oyunu. Telefonda tarayıcıdan oynanır, ana ekrana eklenince uygulama gibi açılır ve çevrimdışı çalışır.

## Oyun

İki mod var: **Sudoku** ve **Ay Bölgeleri**.

### Ay Bölgeleri
- Her satıra, her sütuna ve her renkli bölgeye **bir ay tavşanı** koy. Tavşanlar birbirine değemez, çapraz bile.
- Dokun: ✕ işaretle · Çift dokun (ya da Tek dokunuş modu): seçtiğin taşı koy. ✕ işaretlerini sadece sen koyarsın.
- Doğru taş: taş zıplayarak düşer, piksel halka ve yıldızlar uçar, satır/sütun/bölge boyunca bir dalga geçer; art arda doğrular "x2, x3…" seri sayar. Yanlış taş griye döner, titreyip kaybolur.
- 200 bölüm, 8 dünya; tahta büyür ve bölümler zorlaşır: Hilal Çayırı 5×5 (1–10), Yarım Ay Gölü 6×6 (11–26), Şişkin Ay Ormanı 7×7 (27–48), Dolunay Tepesi 8×8 (49–74), Yıldız Kalesi 9×9 (75–104), Nebula Bahçesi 10×10 (105–136), Gökada Sarayı 11×11 (137–168), Süpernova Tacı 12×12 (169–200). Her bölümün tek bir çözümü vardır; her boyutun içinde bölümler çözücünün arama miktarına göre kolaydan zora dizilir.
- **Taş Dükkânı:** 66 piksel taş. Ay Tavşanı ve Yıldız ücretsiz; 30 hediye taş bölüm bitirdikçe açılır (3. bölümden 380. bölüme kadar); 26 taş coin ile, "Satın al" onayıyla açılır; 8 **özel taş** (Gökkuşağı Kalp, Altın Tavşan, Kristal Kedi, Tek Boynuzlu At, Deniz Kızı, Bebek Ejderha, Ay Perisi, Pembe Ayıcık) 1–3 ödüllü reklam izleyerek açılır.
- Canlar, yıldızlar, coin, ipucu ve çıkartmalar sudoku ile ortaktır.

### Reklamlar (gelir)

Bütün reklamlar ödüllüdür ve oyuncu "▶ Reklam izle" düğmesine basınca oynar:
- Özel taşları açmak (Taş Dükkânı)
- İpucu bitince +1 ipucu
- Canlar bitince +1 can ile aynı tahtada devam (bölüm başına bir kez)
- Bölüm sonunda coin ×2

`src/ads.js` Android uygulamasında AdMob ödüllü videosunu, web'de (sayfa yüklüyorsa) Google H5 Games Ads'i kullanır. İkisi de yoksa ve `ADS.testing` açıksa 5 saniyelik bir **test reklamı** gösterir. Yayından önce aşağıdaki "Play Store" adımlarına bak.

### Skor Tablosu

- Takma adını yaz; her yıldız, tahtanın her satırı için 10 puan getirir (büyük tahtalar daha çok puan).
- Puanlar `api/scores.js` üzerinden bir Neon Postgres tablosunda tutulur (Neon HTTP SQL uç noktası, ek paket yok). Veritabanı bağlı değilse oyun puanı yalnızca cihazda saklar ve bunu söyler.
- Kurulum: Vercel panelinde proje → Storage → Neon (ücretsiz) → projeye bağla. `DATABASE_URL` otomatik eklenir; tablolar ilk istekte kendiliğinden oluşur.

### Sudoku
- **Rakam yerine semboller:** ay, yıldız, kalp, bulut, çiçek, gezegen, elmas, mantar, kurdele; büyük tahtalarda çilek, yonca ve kurabiye de gelir. Ana menüden "Rakamlar" açılırsa klasik sudoku gibi rakamlarla oynanır.
- **180 bölüm, 6 dünya; tahta büyür ve bölümler zorlaşır:** Pembe Bulutlar 4×4 (1–8), Ay Bahçesi 6×6 (9–32), Bulut Kulesi 8×8 (33–62), Yıldız Sarayı 9×9 (63–112), Kuyruklu Yıldız Yolu 10×10 (113–146, 2×5 kutular), Gökada Tahtı 12×12 (147–180, 3×4 kutular). Klavyede 10–12 için 0 ya da a, b, c. Her bölümün **tek bir çözümü** vardır ve tahmin gerektirmeden, mantıkla çözülür. Her boyutun içinde bölümler insan gibi çözen bir puanlamaya göre (tek aday, gizli tek, ipucu sayısı) kolaydan zora dizilir.
- **3 can:** yanlış sembol bir can götürür; canlar biterse bölüm baştan.
- **Ödüller:** hatasız bitirince 3 yıldız; yıldızlar ve ✦ parıltı hücreleri coin kazandırır; oyuna 3 ipucuyla başlanır, bitince coin ile yenisi alınır (1 ipucu 10 coin, 5 ipucu 40 coin). Her 3 bölümde bir yeni piksel çıkartma açılır (10 çıkartma).
- **Not modu:** bir hücreye aday sembolleri küçük olarak işaretle.
- **Animasyonlar:** sembol yerleşince zıplama, yanlışta titreme, satır/sütun/kutu tamamlanınca parlama, bölüm sonunda yıldızlar ve piksel kalp yağmuru; çiptune sesler.

## Play Store'a yükleme (Capacitor + AdMob)

1. [AdMob](https://admob.google.com)'da uygulamayı ekle; bir **Uygulama kimliği** (`ca-app-pub-…~…`) ve bir **Ödüllü reklam birimi** (`ca-app-pub-…/…`) al.
2. Kimlikleri yaz:
   - `capacitor.config.json` → `plugins.AdMob.appIdAndroid`
   - `src/ads.js` → `ADS.rewardedAndroid`, ve `ADS.testing = false`
   Şu an yazılı olanlar Google'ın test kimlikleridir, para kazandırmaz.
3. Android projesini oluştur (Android Studio ve JDK 17 gerekir):
   ```powershell
   npm install
   npm run build:www
   npx cap add android
   ```
4. `android/app/src/main/AndroidManifest.xml` içinde `<application>` altına AdMob uygulama kimliğini ekle:
   ```xml
   <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-…~…"/>
   ```
5. `npm run android` ile Android Studio'yu aç, **Build → Generate Signed App Bundle** ile `.aab` üret ve Play Console'a yükle.
6. Play Console'da: gizlilik politikası adresi olarak `https://lunadoku.vercel.app/privacy.html`, "Reklam içeriyor: Evet", hedef kitle 13+, uygulama simgesi `icons/play-store-512.png`.
7. Yayından sonra AdMob'un verdiği `app-ads.txt` satırını sitenin köküne `app-ads.txt` olarak koy.

Oyun içeriği değişince: `npm run build:www` ve `npx cap sync android`.

## Çalıştırma
Herhangi bir statik sunucu yeter:
```powershell
python -m http.server 5173
```
Sonra `http://localhost:5173`. Telefonda oynamak için klasörü GitHub Pages gibi bir HTTPS adresine koyup telefondan açın, **Paylaş → Ana Ekrana Ekle** deyin.

## Yapı
| Dosya | Görev |
|---|---|
| `src/sudoku.js` | Bulmaca üretici, tek çözüm kontrolü ve zorluk puanı (4×4, 6×6, 8×8, 9×9, 10×10, 12×12) |
| `src/sudoku-data.js` | 180 hazır sudoku bölümü (hücre başına bir base-36 karakter); `node tools/gen-sudoku.mjs` ile yeniden üretilir |
| `src/regions.js` | Ay Bölgeleri kuralları, tek çözüm kontrolü, zorluk ölçümü; 10×10 ve üstü için bölgeleri onararak tek çözüme indiren üretici |
| `src/regions-data.js` | 200 hazır bölüm; `node tools/gen-regions.mjs` ile yeniden üretilir |
| `src/levels.js` | Bölüm tablosu, yıldız/coin/ipucu/puan/çıkartma kuralları, kayıt |
| `api/scores.js` | Skor tablosu API'si (Vercel fonksiyonu, Neon Postgres) |
| `tools/make-icon.py` | Uygulama simgelerini ana ekrandaki 32×32 ay+tavşan çiziminden üretir (Play Store 512 px dahil) |
| `src/ads.js` | Ödüllü reklamlar: AdMob (Android), H5 Games Ads (web), test reklamı |
| `tools/build-www.mjs` | Capacitor için oyunu `www/` klasörüne kopyalar |
| `privacy.html` | Gizlilik politikası (Play Store ve AdMob için gerekli) |
| `src/sprites.js` | Tüm piksel çizimler; şekil formüllerinden çizilip otomatik çerçevelenir |
| `src/audio.js` | WebAudio ile ses efektleri (ses dosyası yok) |
| `src/app.js` | Ekranlar, tahta etkileşimi, ödül ve animasyonlar |
| `sw.js`, `manifest.webmanifest` | Çevrimdışı çalışma ve ana ekrana ekleme |

Bağımlılık yok; tamamen HTML, CSS ve JavaScript. Font: Pixelify Sans (OFL, `fonts/OFL.txt`).

## Testler
```powershell
npm test
```
Sudokudaki 180 ve Ay Bölgeleri'ndeki 200 bölümün hepsinin geçerli olduğunu ve **tam olarak bir** çözümü olduğunu, yıldız/coin/kilit/çıkartma kurallarını test eder.
