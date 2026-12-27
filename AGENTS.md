# AGENTS.md

Dombili: çevredeki iyi mekânları ve orada yenecek en iyi yemeği bulan ajan. Amaç ve kapsam INTENT.md'dedir; kapsam dışı bir şey eklemeden önce kullanıcıya sor.

## Komutlar

- `npm start` (anahtarlar varsa gerçek veri), `npm start -- --ornek`
- `npm test`, `npm run eval`: ajan, denetim ya da yönerge değişince ikisini de çalıştır. `npm run eval -- --canli` Claude'u yeniden çağırır ve ücretlidir.
- `npm run sor -- "Yakında iyi lahmacun nerede?"` (gerçek veri), `npm run sor -- --ornek "..."` (uydurma veri; Claude anahtarı yine gerekir)
- `node scripts/google-dene.js`: Google anahtarını dener. Deneme anahtarı günde 100 istekle sınırlıdır.

- `npm run gizlilik`: commit öncesi gizlilik kontrolü. İlk klonlamada: `git config core.hooksPath .githooks`

## Yapı

- `src/kaynak.js` arama ve sıralama, `src/menu.js` menü okuma, `src/hafiza.js` zevk ve ziyaretler
- `src/ajan.js` sistem yönergesi ve araçlar, `src/denetim.js` önerileri kaynakla karşılaştırma
- `src/server.js` + `public/` ekran, `eval/` test seti ve puanlama
- `public/harita.js` il haritası ve ilçe merkezleri, `public/ilceler.js` ilçe sınırları; elle değiştirme, `scripts/harita-yap.js` üretir. OpenStreetMap kaynağı ekranda görünmeli
- `public/logo.svg` logo; aynısı hareket için `public/index.html` içinde de durur, `public/simge.svg` yazısız sekme simgesi. Biri değişince üçünü de güncelle
- `data/sample/yanitlar.json` anahtarsız örnekte gösterilen kayıtlı yanıtlar
- `data/sample/mekanlar.json` uydurma mekânlar, Google yanıtıyla aynı biçimde

## Ölçümü anahtarsız yenileme

1. `node eval/olc.js --istem <klasör>` ile istemleri yaz.
2. Ayrı bir ajana yalnızca o klasörü okut; `eval/`, `src/`, `tests/` yasak. Dört yanıtı `eval/yanitlar.json` içinde birleştir.
3. `npm run eval`

## Video

`cd video && npm install && npm run prepare-assets && npm run render`. `docs/demo.mp4` ve ekran görüntüleri yalnızca örnek veriden çekilir. Tek istisna, kullanıcının isteğiyle eklenen `docs/demo-gercek.mp4`; yenisini kullanıcı istemeden depoya koyma ve önce kayıtlı konumun görünmediğini kontrol et. Konuşma metni `video/anlatim.json` dosyasındadır; ses Supertonic 3 ile üretilir, kurulumu `video/seslendir.py` başında yazar. `npm run gercek` gerçek veriyle ikinci bir video üretir, çıktısı `data/private/video/` dışına taşınmaz. Yeni video üretmeden önce sahneleri ve altyazıları kullanıcıya onaylat.

## Kurallar

- Dışarıdan gelen metni ekrana `textContent` ile yaz, HTML olarak ekleme.
- Modelin yanıtını `src/denetim.js` süzgecinden geçirmeden gösterme.
- Gizlilik hook'larını gevşetme, `--no-verify` kullanma.
- Depo herkese açıktır. Anahtar, konum, ev adresi ya da `data/private/` içeriğini hiçbir izlenen dosyaya, teste, ekran görüntüsüne ya da commit mesajına koyma.
- Anahtarlar yalnızca `.env` dosyasında durur. Kullanıcıdan anahtarı sohbete yazmasını isteme.
- Google ya da başka mekân sitelerinin sayfalarını kazıma. Google yanıtlarını depoya kaydetme; örnek veri uydurmadır.
- Google verisini, girdiyi eğitimde kullanan bir modele gönderme.
- Google kaynaklı her öneriyi Google Haritalar bağlantısıyla göster.
- Kaynakta olmayan yemek, fiyat ya da sayı yazma; "bulunamadı" de.
- Kullanıcı yazılımcı değildir: adımları sade dille anlat, teknik seçimi sen yap.
- Kütüphane kullanmadan önce güncel belgesini oku.
- Önemli kararları PROGRESS.md'ye, davranış değişikliklerini README'ye yaz.
