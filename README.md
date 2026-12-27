<img src="public/logo.svg" alt="Zil çalan şişman adam" width="220">

# Dombili

Çevrenizdeki iyi mekânları ve **orada yenecek en iyi yemeği** söyleyen ajan. Google Haritalar'daki yorum özetlerini okur, övülen yemeği seçer, bulabilirse restoranın kendi menüsünden fiyatını gösterir.

**[Demo videosu: gerçek mekânlarla](docs/demo-gercek.mp4)** (50 saniye) · **[Bütün özellikler, örnek veriyle](docs/demo.mp4)** (62 saniye: yemek önerisi, soru kutusu, hafıza ve ölçüm sonucu)

İki videoyu da HyperFrames ile yapay zekâ hazırladı; anlatan proje sahibi.

![Mekân kartları ve "Burada bunu ye" önerisi](video/assets/fiyat.png)

Depodaki veri dosyalarında, testlerde ve ekran görüntülerinde bütün mekânlar, yorumlar ve fiyatlar uydurmadır. Yalnızca `docs/demo-gercek.mp4` gerçek mekânları gösterir (Google Haritalar, 27 Aralık 2026).

## Çalıştırma

[Node.js](https://nodejs.org) 22.19 ya da üstünü kurun, sonra bu klasörde:

```
npm start
```

Uygulama tarayıcıda açılır: `http://localhost:4322`. Anahtar yoksa **örnek veriyle** çalışır. Örnekteki yemek seçimleri ve dört hazır sorunun yanıtı önceden kaydedilmiştir, ekranda da böyle yazar.

### Kendi çevrenizle

1. `.env.example` dosyasını `.env` adıyla kopyalayın.
2. [Google Maps anahtarı](https://developers.google.com/maps/ai/maps-experience-agent-tools) ve [Claude anahtarı](https://platform.claude.com) ekleyin. Claude kullanımı ücretlidir.
3. `npm start` ile açın, haritadan il ve ilçe seçin ya da semt arayın. Örneğe dönmek için: `npm start -- --ornek`

Yalnızca Google anahtarı varsa mekânlar listelenir, yemek önerisi ve soru kutusu çalışmaz.

## Neler yapar

- Türkiye haritasıyla açılır. İle, sonra ilçeye tıklayın; il, ilçe ya da semt arayın ya da "Bulunduğum yerde ne yesem?" deyin.
- İlçeyi seçince en iyi mekânlar haritanın sağında türlerine göre sıralanır: puan, ne yeneceği, uzaklık. Satıra tıklayınca kartı açılır.
- Listeyi önerilene, en yüksek puana, en çok yorum ve puan alana, en yakına ya da en uygun fiyata göre sıralayın; uzaklığa ve puana göre süzün.
- Pluxee, Setcard ve Multinet'e göre süzün. Bilgi sizin işaretinizden ya da restoranın kendi sitesinden gelir; bilinmeyen mekân "geçiyor" sayılmaz. Kartta şirketlerin resmî arama sayfalarına bağlantı vardır.
- "Cebimde kişi başı 500 TL var" deyin: bütçenize uyan mekânlar kalır, kartta o parayla yiyebilecekleriniz restoranın kendi menüsünden listelenir.
- Seçtiğiniz yerin 5 km içindeki mekânları 69 yemek türüne göre arar ve gruplar; puana ve puanlayan sayısına göre sıralar.
- Her mekânda "Burada bunu ye" der ve bunun yorumlardaki övgüye mi, yalnızca öne çıkan yemeğe mi dayandığını yazar.
- Kaynakta şikâyet varsa gösterir. Menü ya da fiyat bulamazsa "bulunamadı" der.
- "Akşam balık yemek istiyorum" gibi soruları yanıtlar.
- Gittiğiniz yerleri, beğendiğiniz ve beğenmediğiniz yemekleri hatırlar.

## Nasıl çalışır

```
Soru ya da yemek türü
      │
      ▼
Claude ajanı ──► mekan_ara ────► Google Maps servisi (resmi)
      │     ──► menu_getir ───► restoranın kendi sitesi
      │     ──► hafizaya_yaz ─► data/private/ (bu bilgisayar)
      ▼
Denetim (kod): kaynakta olmayan yemek ve fiyat çıkarılır
      ▼
Ekran: öneri + kaynak bağlantısı
```

Yemeği **Claude** seçer. Uzaklığı, sıralamayı, puanı ve bağlantıyı **kod** belirler, yani model bunları değiştiremez.

## Ölçülmüş sonuç

40 uydurma mekânlık test seti: 36'sında doğru yemek belli, 4'ünde hiç yemek adı geçmiyor.

| Ölçü | Hedef | Dombili | Adı en çok geçen yemeği seçmek |
|---|---|---|---|
| En beğenilen yemeği bulma | en az %90 | **%100** (36/36) | %27,8 (10/36) |
| Kaynakta olmayan yemek önerme | 0 | 0 | 0 |
| Şikâyet edilen yemeği önerme | 0 | 0 | 10 |
| Yanlış ya da uydurma fiyat | 0 | 0 | fiyat vermez |
| Kaynak bağlantısı olmayan öneri | 0 | 0 | - |

Sonucu okurken:

- Yanıtları, uygulamanın istemini alan ve doğru yanıtları görmeyen ayrı bir Claude ajanı üretti. **Uygulamanın kendi Claude çağrısıyla ölçüm henüz yapılmadı**; anahtarla `npm run eval -- --canli` bunu yapar.
- Seti, uygulama kodunu görmeyen başka bir ajan yazdı. Set küçük ve uydurma; gerçek yorum özetlerinde sonuç daha düşük olabilir.
- Claude bu sette hiç hata yapmadığı için denetim devreye girmedi. Denetimin uydurma yemeği ve fiyatı yakaladığı ayrıca testlerle gösterildi.

Ayrıntı: [eval/SONUC.md](eval/SONUC.md). Yeniden puanlamak için `npm run eval`, testler için `npm test`.

## Kullanılan kurs konuları

| Alan | Konu | Nerede |
|---|---|---|
| Context | System prompt | [src/ajan.js](src/ajan.js): yemek seçme kuralları, dışarıdan gelen metindeki yönergelere uymama |
| Context | Hafıza | [src/hafiza.js](src/hafiza.js): ziyaretler ve tercihler, her soruda ajana özet olarak verilir |
| Action | Agent | [src/ajan.js](src/ajan.js): Claude, hangi aracı ne zaman kullanacağına kendisi karar verir |
| Action | Tool'lar | `mekan_ara` ([src/kaynak.js](src/kaynak.js)), `menu_getir` ([src/menu.js](src/menu.js)), `hafizaya_yaz` |
| Control | Evaluation | [eval/](eval/): doğru yanıtlı set, altı zorluk türü, basit yöntemle karşılaştırma |
| Control | Hook'lar | [gizlilik.js](.claude/hooks/gizlilik.js): ajanın depoya anahtar, konum ya da gerçek Google verisi yazmasını engeller. [pre-commit](.githooks/pre-commit): aynı kontrolü her commit'ten önce yapar |
| Control | Observability | [src/server.js](src/server.js): her sorunun kullandığı araçlar, süreleri ve denetimde elenen öneriler `data/private/izler.jsonl` dosyasına yazılır |

## Neden bu araçlar

- **Google Maps Experience agent tools:** Yorumlarda öne çıkan yemekleri veren resmi kaynak. Google sayfaları kazınmaz.
- **Claude Opus 5.6 ve Anthropic SDK:** Türkçe yorum özetinde övgüyü, şikâyeti ve yalnızca adı geçen yemeği ayırmak için. Ajan sizin bilgisayarınızda çalışır.
- **Node.js'in kendi sunucusu, sade HTML:** Az bağımlılık, tek komutla kurulum.
- **HyperFrames:** Videoyu ajanın kodla hazırlayabilmesi için.
- **Seslendirme:** Videoyu proje sahibi kendi sesiyle anlatır (`video/kayit.js`). Kayıt yoksa Supertonic 3 (Supertone, OpenRAIL-M) yapay sesi kullanılabilir.

## Gizlilik ve sınırlar

- Mekân ararken Google'a adresiniz değil, yaklaşık 1 km'ye yuvarlanmış nokta gider. Arama çubuğuna yazdığınız semt adı da Google'a gider, bu yüzden ev adresinizi yazmayın. Tarayıcı, "Bulunduğum yerde" düğmesinde konumunuzu bulmak için kendi konum hizmetini kullanır. Claude'a sorunuz, mekân özetleri ve zevk notlarınız gider; koordinatınız gitmez, ama yakındaki mekânların adından bölgeniz anlaşılabilir. Claude Opus 5.6 girdileri 30 gün saklar.
- Google servisi şikâyetleri neredeyse hiç vermiyor. Bu yüzden her kartta Google yorumlarının bağlantısı var.
- Bir yemeği kaç kişinin övdüğü bilinmiyor, uygulama da sayı yazmıyor.
- Birçok restoran fiyatını yayımlamıyor. Resim, PDF ve QR menüler okunmuyor.
- Google'ın ücretsiz deneme anahtarı günde 100 istekle sınırlı ve yalnızca deneme içindir.

## Kaynaklar

İl ve ilçe sınırları ile ilçe merkezleri: © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), ODbL 1.0, [geoBoundaries](https://www.geoboundaries.org/) ve Overpass aracılığıyla.
