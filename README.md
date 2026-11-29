# 🌙 Lunadoku

Pembe, piksel ve ay temalı bir sudoku bulmaca oyunu. Telefonda tarayıcıdan oynanır, ana ekrana eklenince uygulama gibi açılır ve çevrimdışı çalışır.

## Oyun

İki mod var: **Sudoku** ve **Ay Bölgeleri**.

### Ay Bölgeleri
- Her satıra, her sütuna ve her renkli bölgeye **bir ay tavşanı** koy. Tavşanlar birbirine değemez, çapraz bile.
- Dokun: ✕ işaretle · Çift dokun (ya da Tavşan modu): tavşan koy. Doğru tavşan, ulaşamayacağı hücreleri otomatik ✕ ile işaretler.
- 30 bölüm: Hilal Çayırı (5×5), Yarım Ay Gölü (6×6), Dolunay Tepesi (7×7). Her bölümün tek bir çözümü vardır.
- Canlar, yıldızlar, coin, ipucu ve çıkartmalar sudoku ile ortaktır.

### Sudoku
- **Rakam yerine semboller:** ay, yıldız, kalp, bulut, çiçek, gezegen, elmas, mantar, kurdele. Ana menüden "Rakamlar" açılırsa klasik sudoku gibi rakamlarla oynanır.
- **30 bölüm, 3 dünya:** Pembe Bulutlar (4×4), Ay Bahçesi (6×6), Yıldız Sarayı (9×9). Her bölümün **tek bir çözümü** vardır ve her dünyanın sonuna doğru ipuçları azalır.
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
| `src/sudoku.js` | Bulmaca üretici, tek çözüm kontrolü yapan çözücü (4×4, 6×6, 9×9) |
| `src/regions.js` | Ay Bölgeleri üretici ve tek çözüm kontrolü yapan çözücü |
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
