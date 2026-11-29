# 🌙 Lunadoku

Pembe, piksel ve ay temalı bir sudoku bulmaca oyunu. Telefonda tarayıcıdan oynanır, ana ekrana eklenince uygulama gibi açılır ve çevrimdışı çalışır.

## Oyun

İki mod var: **Sudoku** ve **Ay Bölgeleri**.

### Ay Bölgeleri
- Her satıra, her sütuna ve her renkli bölgeye **bir ay tavşanı** koy. Tavşanlar birbirine değemez, çapraz bile.
- Dokun: ✕ işaretle · Çift dokun (ya da Tek dokunuş modu): seçtiğin taşı koy. ✕ işaretlerini sadece sen koyarsın.
- 30 bölüm, 5 dünya; tahta büyür ve bölümler zorlaşır: Hilal Çayırı 5×5 (1–3), Yarım Ay Gölü 6×6 (4–8), Şişkin Ay Ormanı 7×7 (9–15), Dolunay Tepesi 8×8 (16–22), Yıldız Kalesi 9×9 (23–30). Her bölümün tek bir çözümü vardır; her boyutun içinde bölümler çözücünün arama miktarına göre kolaydan zora dizilir.
- **Taş Dükkânı:** çift dokununca konacak taşı seç. Ay Tavşanı ve Yıldız ücretsiz; diğerleri coin ile, "Satın al" onayıyla açılır.
- Canlar, yıldızlar, coin, ipucu ve çıkartmalar sudoku ile ortaktır.

### Sudoku
- **Rakam yerine semboller:** ay, yıldız, kalp, bulut, çiçek, gezegen, elmas, mantar, kurdele. Ana menüden "Rakamlar" açılırsa klasik sudoku gibi rakamlarla oynanır.
- **30 bölüm, 4 dünya; tahta büyür ve bölümler zorlaşır:** Pembe Bulutlar 4×4 (1–4), Ay Bahçesi 6×6 (5–12), Bulut Kulesi 8×8 (13–20), Yıldız Sarayı 9×9 (21–30). Her bölümün **tek bir çözümü** vardır ve tahmin gerektirmeden, mantıkla çözülür. Her boyutun içinde bölümler insan gibi çözen bir puanlamaya göre (tek aday, gizli tek, ipucu sayısı) kolaydan zora dizilir.
- **3 can:** yanlış sembol bir can götürür; canlar biterse bölüm baştan.
- **Ödüller:** hatasız bitirince 3 yıldız; yıldızlar ve ✦ parıltı hücreleri coin kazandırır; coin ile ipucu alınır (15 coin). Her 3 bölümde bir yeni piksel çıkartma açılır (10 çıkartma).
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
| `src/sudoku-data.js` | 30 hazır sudoku bölümü; `node tools/gen-sudoku.mjs` ile yeniden üretilir |
| `src/regions.js` | Ay Bölgeleri kuralları, tek çözüm kontrolü ve zorluk ölçümü |
| `src/regions-data.js` | 30 hazır bölüm; `node tools/gen-regions.mjs` ile yeniden üretilir |
| `src/levels.js` | Bölüm tablosu, yıldız/coin/çıkartma kuralları, kayıt |
| `src/sprites.js` | Tüm piksel çizimler; şekil formüllerinden çizilip otomatik çerçevelenir |
| `src/audio.js` | WebAudio ile ses efektleri (ses dosyası yok) |
| `src/app.js` | Ekranlar, tahta etkileşimi, ödül ve animasyonlar |
| `sw.js`, `manifest.webmanifest` | Çevrimdışı çalışma ve ana ekrana ekleme |

Bağımlılık yok; tamamen HTML, CSS ve JavaScript. Font: Pixelify Sans (OFL, `fonts/OFL.txt`).

## Testler
```powershell
npm test
```
30 bölümün hepsinin geçerli olduğunu ve **tam olarak bir** çözümü olduğunu, yıldız/coin/kilit/çıkartma kurallarını test eder.
