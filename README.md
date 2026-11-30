# 🌙 Lunadoku

Pembe, piksel ve ay temalı bir sudoku bulmaca oyunu. Telefonda tarayıcıdan oynanır, ana ekrana eklenince uygulama gibi açılır ve çevrimdışı çalışır.

## Oyun

İki mod var: **Sudoku** ve **Ay Bölgeleri**.

### Ay Bölgeleri
- Her satıra, her sütuna ve her renkli bölgeye **bir ay tavşanı** koy. Tavşanlar birbirine değemez, çapraz bile.
- Dokun: ✕ işaretle · Çift dokun (ya da Tek dokunuş modu): seçtiğin taşı koy. ✕ işaretlerini sadece sen koyarsın.
- 60 bölüm, 5 dünya; tahta büyür ve bölümler zorlaşır: Hilal Çayırı 5×5 (1–6), Yarım Ay Gölü 6×6 (7–16), Şişkin Ay Ormanı 7×7 (17–28), Dolunay Tepesi 8×8 (29–42), Yıldız Kalesi 9×9 (43–60). Her bölümün tek bir çözümü vardır; her boyutun içinde bölümler çözücünün arama miktarına göre kolaydan zora dizilir.
- **Taş Dükkânı:** 22 piksel taş. Ay Tavşanı ve Yıldız ücretsiz; 7 taş bölüm bitirdikçe açılır (Hilal 3, Lila Kedi 8, Güneş 15, Gezegen 25, Kurdele 35, Taç 50, Ay Prensesi 80 bölüm); kalan 13 taş coin ile, "Satın al" onayıyla açılır.
- Canlar, yıldızlar, coin, ipucu ve çıkartmalar sudoku ile ortaktır.

### Skor Tablosu

- Takma adını yaz; her yıldız, tahtanın her satırı için 10 puan getirir (büyük tahtalar daha çok puan).
- Puanlar `api/scores.js` üzerinden bir Neon Postgres tablosunda tutulur (Neon HTTP SQL uç noktası, ek paket yok). Veritabanı bağlı değilse oyun puanı yalnızca cihazda saklar ve bunu söyler.
- Kurulum: Vercel panelinde proje → Storage → Neon (ücretsiz) → projeye bağla. `DATABASE_URL` otomatik eklenir; tablolar ilk istekte kendiliğinden oluşur.

### Sudoku
- **Rakam yerine semboller:** ay, yıldız, kalp, bulut, çiçek, gezegen, elmas, mantar, kurdele. Ana menüden "Rakamlar" açılırsa klasik sudoku gibi rakamlarla oynanır.
- **60 bölüm, 4 dünya; tahta büyür ve bölümler zorlaşır:** Pembe Bulutlar 4×4 (1–6), Ay Bahçesi 6×6 (7–20), Bulut Kulesi 8×8 (21–36), Yıldız Sarayı 9×9 (37–60). Her bölümün **tek bir çözümü** vardır ve tahmin gerektirmeden, mantıkla çözülür. Her boyutun içinde bölümler insan gibi çözen bir puanlamaya göre (tek aday, gizli tek, ipucu sayısı) kolaydan zora dizilir.
- **3 can:** yanlış sembol bir can götürür; canlar biterse bölüm baştan.
- **Ödüller:** hatasız bitirince 3 yıldız; yıldızlar ve ✦ parıltı hücreleri coin kazandırır; oyuna 3 ipucuyla başlanır, bitince coin ile yenisi alınır (1 ipucu 10 coin, 5 ipucu 40 coin). Her 3 bölümde bir yeni piksel çıkartma açılır (10 çıkartma).
- **Not modu:** bir hücreye aday sembolleri küçük olarak işaretle.
- **Animasyonlar:** sembol yerleşince zıplama, yanlışta titreme, satır/sütun/kutu tamamlanınca parlama, bölüm sonunda yıldızlar ve piksel kalp yağmuru; çiptune sesler.

## Çalıştırma
Herhangi bir statik sunucu yeter:
```powershell
python -m http.server 5173
```
Sonra `http://localhost:5173`. Telefonda oynamak için klasörü GitHub Pages gibi bir HTTPS adresine koyup telefondan açın, **Paylaş → Ana Ekrana Ekle** deyin.

## Yapı
| Dosya | Görev |
|---|---|
| `src/sudoku.js` | Bulmaca üretici, tek çözüm kontrolü ve zorluk puanı (4×4, 6×6, 8×8, 9×9) |
| `src/sudoku-data.js` | 60 hazır sudoku bölümü; `node tools/gen-sudoku.mjs` ile yeniden üretilir |
| `src/regions.js` | Ay Bölgeleri kuralları, tek çözüm kontrolü ve zorluk ölçümü |
| `src/regions-data.js` | 60 hazır bölüm; `node tools/gen-regions.mjs` ile yeniden üretilir |
| `src/levels.js` | Bölüm tablosu, yıldız/coin/ipucu/puan/çıkartma kuralları, kayıt |
| `api/scores.js` | Skor tablosu API'si (Vercel fonksiyonu, Neon Postgres) |
| `tools/make-icon.py` | 32×32 piksel uygulama simgesini çizer |
| `src/sprites.js` | Tüm piksel çizimler; şekil formüllerinden çizilip otomatik çerçevelenir |
| `src/audio.js` | WebAudio ile ses efektleri (ses dosyası yok) |
| `src/app.js` | Ekranlar, tahta etkileşimi, ödül ve animasyonlar |
| `sw.js`, `manifest.webmanifest` | Çevrimdışı çalışma ve ana ekrana ekleme |

Bağımlılık yok; tamamen HTML, CSS ve JavaScript. Font: Pixelify Sans (OFL, `fonts/OFL.txt`).

## Testler
```powershell
npm test
```
Her iki moddaki 60'ar bölümün hepsinin geçerli olduğunu ve **tam olarak bir** çözümü olduğunu, yıldız/coin/kilit/çıkartma kurallarını test eder.
