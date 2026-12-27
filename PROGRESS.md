# PROGRESS

## Plan

Durum: plan ve INTENT.md 27 Aralık 2026'da onaylandı. Ekran, ölçüm, README ve video hazır; ajanın uygulama içinden gerçek modelle denemesi Claude anahtarını bekliyor.

1. Kaynağı dene: Google servisi Türkçe ve öne çıkan yemeklerle yanıt veriyor mu?
2. Ajan ve araçları: mekân ara, menü bul, hafızayı oku ve yaz
3. Arayüz: türe göre liste, "Burada bunu ye" kartı, soru kutusu, gittim ve beğendim
4. Koruma: anahtarın, konumun ve özel verinin GitHub'a gitmesini engelleyen kontrol
5. Ölçüm: doğru yanıtlı test seti ve basit yöntemle karşılaştırma
6. README, HyperFrames ile video, GitHub

### Parçalar ve kurs konuları

| Parça | Alan | Kurs konusu |
|---|---|---|
| Zevk ve ziyaret hafızası, sistem yönergesi | Context | hafıza, system prompt |
| Claude ajanı, mekân arama, menü ve hafıza araçları | Action | agent, tool |
| Test seti ve puanlama, çalışma kayıtları | Control | evaluation, observability |

Derinlemesine gösterilecek konu: evaluation.

## 27 Aralık 2026

### Kararlar ve nedenleri

| Karar | Neden |
|---|---|
| Google sayfaları kazınmaz | [Kullanım koşulları](https://cloud.google.com/maps-platform/terms) 3.2.3(a) yasaklıyor |
| Kaynak: [Maps Experience agent tools](https://developers.google.com/maps/ai/maps-experience-agent-tools) | Resmi. Yorumlardan öne çıkan yemekleri özetliyor, puan ve puanlayan sayısını yazıyor |
| Ücretsiz model katmanı kullanılmaz | Google, içeriğin girdiyi eğitimde kullanan modellere verilmesini yasaklıyor |
| Google yanıtları depoya konmaz, örnekler uydurmadır | Koşullar saklamayı kısıtlıyor, depo herkese açık |

### Açık riskler

- Deneme anahtarı günde 100 istekle sınırlı ve yalnızca deneme amaçlı.
- Birçok mekân fiyatını yayımlamıyor.

### Adım 1: Google servisini deneme (tamamlandı)

39 gerçek istek yapıldı, hepsi 200 döndü (biri yaklaşık 2 saniye) ama bir kısmı boştu. Yanıtlar depoya kaydedilmedi.

| Bilgi | Sonuç |
|---|---|
| Puan, puanlayan sayısı, konum, bağlantı | Geliyor |
| Öne çıkan yemekler, Türkçe | Ücretsiz deneme anahtarıyla geliyor, her mekânda değil |
| Fiyat | Kişi başı aralık geliyor, yemek fiyatı gelmiyor |
| Şikâyetler | Gelmiyor. Doğrudan sorulan yedi istekte de servis boş döndü |
| Öne çıkan yemeğin kaç kişi tarafından övüldüğü | Gelmiyor |

Ajan için çıkan kurallar:

- Aynı soru bazen boş, bazen dolu dönüyor. Dört tekrarda bulunan mekân: 3 mekân istenen ayrıntılı arama 1, 0, 0, 1; 10 mekân istenen 8, 8, 9, 6; ayrıntısız 5 mekânlık arama hep 5. Bu yüzden ayrıntılı aramada 10 mekân iste, boş yanıtta bir kez yinele.
- Soruyu sade tut. Uzun, açıklamalı bir soru başka bir şehre kaydı.
- Konum yalnızca tercih sayılıyor: 5 km dışından sonuç geliyor. Uzaklığı kod hesaplayıp elemeli.
- Bir arama her iyi mekânı getirmiyor. Türlere ayrı ayrı sor, birleştir, tekrarları mekân kimliğiyle ele.
- Mekânın yemek ayrıntısı eksikse adıyla ikinci kez sor.
- "Öne çıkan yemek" menü vurgusu olabilir. "Yorumlarda en çok beğenilen" diye yalnızca özet bunu söylüyorsa yaz.

Karar: INTENT.md'deki şikâyet maddesi "kaynakta varsa göster, yorumların bağlantısını koy" oldu.

### Adım 2: Ajan ve araçları

Yazılanlar: mekân arama, menü okuma, hafıza, ajan, denetim, komut satırı ve 14 test. Testlerde Claude'un yerine yerel bir sunucu yanıt verir; **gerçek modelle henüz denenmedi**.

| Karar | Neden |
|---|---|
| Ajan kullanıcının bilgisayarında çalışır (Claude Messages API, tool runner) | Zevk ve ziyaret bilgisi yerelde kalsın. Anthropic'in barındırdığı ajan hizmeti oturum geçmişini saklıyor |
| Model `claude-opus-5-6`, sunucuda konuşma saklama (`thread`) kapalı, reddedilen istekte yedek model açık | Güncel varsayılan model. Gereksiz saklama yok |
| Her öneri kodla denetlenir (`src/denetim.js`) | Kaynakta geçmeyen yemek, fiyat ve alıntı kullanıcıya ulaşmasın. Puan, uzaklık ve bağlantı modelden alınmaz |
| Sıralama ortalamaya çekilmiş puanla | 6 kişinin verdiği 5,0, 2.150 kişinin 4,7'sini geçmesin |
| Konum kodda yuvarlanır | .env'e tam adres yazılsa bile Google'a yaklaşık nokta gider |
| Menü yalnızca Google'ın verdiği siteden, robots.txt'ye uyarak okunur | Model adres seçemez, yerel ağa istek atılamaz |

Gerçek denemede bulunup düzeltilenler:

- Menüsünü sayfalara bölen sitede yalnızca bir sayfa okunuyordu. Artık fiyat yazan bütün sayfalar okunuyor (en çok beş bağlantı).
- Bir sitede blog yazısı menü sanılıyordu. Fiyatsız sayfa artık ancak adı menü ise kabul ediliyor.

Bilinen sınırlar:

- Denenen altı siteden ikisi fiyatlı, ikisi fiyatsız menü verdi, ikisinde menü bulunamadı. Resim, PDF ve QR menüler okunmuyor.
- Denetim önerileri yakalar. Serbest cümledeki fiyatı da yakalar ama oradaki yemek adını tek tek sınamaz.
- Kullanılan Claude modeli girdileri 30 gün saklıyor. Google "model tarafından saklanmama" istiyor; kişisel denemede risk düşük, yayına alınırsa yeniden değerlendirilmeli.

### Adım 3: Ekran

| Karar | Neden |
|---|---|
| Kart, garson adisyonu biçiminde; yemeğin adı en büyük yazı | Kullanıcının asıl sorusu "burada ne yiyeyim?" |
| Açılışta yalnızca ilk dört tür aranır, sonuçlar bellekte tutulur | Deneme anahtarının günlük sınırı 100 istek |
| Fiyatı kart için kod okur, yalnızca aynı adlı satırdan | Benzer yemeğin fiyatı yanlışlıkla gösterilmesin |
| Örnek modda önceden alınmış yanıtlar | Başkası anahtar almadan deneyebilsin. Ekranda böyle olduğu yazar |

Örnek mod ekranı bilgisayar ve telefon boyutunda denendi. Gerçek Google verisiyle kebap (8 mekân) ve köfte (2 mekân) listelendi, Claude anahtarı olmadığı için yemek seçimi yapılmadı.

### Adım 5: Ölçüm

- Seti kodu görmeyen bir ajan yazdı, yanıtları doğru cevapları görmeyen başka bir ajan verdi. Sonuç: 36/36, basit yöntem 10/36.
- Set yazarı "kebap → kebabı" yumuşamasının metin aramada kaçacağını bildirdi. Denetim bu yüzden doğru yemeği eleyebilirdi; ölçümden önce `src/metin.js` düzeltildi.
- Claude bu sette hata yapmadı. Set, modeli zorlamıyor; sonraki sürümde gerçek kullanımda yanlış çıkan örnekler eklenmeli.

### Adım 6: README ve video

Video HyperFrames ile, yalnızca örnek ekranlardan üretildi. Müzik kodla üretildi, telifli kayıt yok.

### Haritalı açılış sayfası (kullanıcı isteği)

Kullanıcı videoda konum seçilemediğini fark etti; açılışın İstanbul haritası ve arama çubuğuyla başlamasını istedi.

| Karar | Neden |
|---|---|
| İlçe sınırları OpenStreetMap'ten, geoBoundaries üzerinden | Açık lisans (ODbL). Kaynak ekranda ve README'de yazar. |
| Harita dosyası depoda, dış harita servisi yok | Anahtar gerekmez, ilçe seçimi harita servisine gitmez |
| Arama merkezi ilçenin çarşısı (elle yazılmış yaklaşık noktalar) | Şile, Çatalca gibi ilçelerin geometrik ortası orman |
| "Merkezi büyüt" düğmesi | Merkezdeki ilçeler bütün haritada okunmayacak kadar küçük |
| Örnek mekânlar seçilen ilçenin çevresine yerleşir | Her ilçe anahtarsız denenebilsin; uzaklıklar ve kayıtlı yanıtlar geçerli kalır |

Seçilen konum `data/private/konum.json` içinde kalır. Demo videosu bu sayfadan önce üretildi; içeriği onaylanınca yenilenecek.

### Adım 4: Gizlilik koruması

- `scripts/gizlilik-kontrol.js` anahtar, `.env`'deki konum, `data/private/yasakli.txt` sözleri, gerçek Google Maps verisi ve e-posta arar. Bulduğu değeri ekrana yazmaz.
- Aynı kontrol git'in `pre-commit` hook'unda ve Claude Code hook'unda çalışır. Geçici bir depoda gerçek commit ile denendi.
- Sınır: resim ve videonun içine bakamaz. Ekranlar bu yüzden yalnızca örnek veriden çekilir.

### Yemek türleri (kullanıcı isteği)

Kullanıcının verdiği listeyle tür sayısı 10'dan 69'a çıktı. Sık kullanılan 10 tür açık, kalanı "Diğer türler" altında. Listedeki Tarihi, Markalar ve AVM yemek türü olmadığı için eklenmedi. Bir türe basmadan Google'da aranmaz, günlük istek sınırı korunur.

### Türkiye haritası, sağ panel ve yumuşak renkler (kullanıcı isteği)

| Karar | Neden |
|---|---|
| Açılış İstanbul yerine Türkiye: il, sonra ilçe | Kullanıcı istedi. INTENT'teki "Türkiye rehberi" yapılmadı: uygulama hâlâ yalnızca seçilen yerin çevresini arar |
| İlçe merkezleri OpenStreetMap'ten (Overpass) | 973 ilçenin 759'unda resmî merkez, 175'inde ilçe içindeki yerleşim noktası, İstanbul'un 39 ilçesinde elle yazılmış çarşı |
| İlçe sınırları ayrı dosyada (1,1 MB) | Açılış hızlı kalsın, il seçilince yüklensin |
| Panel ve liste sayfası aynı aramayı paylaşır | Aynı ilçe için Google'a iki kez sorulmaz |
| Panel mekânları ilçe sınırına göre değil, ilçe merkezinin 5 km çevresine göre seçer | Google aramayı daireyle yapar; sınıra yakın komşu ilçe mekânları da görünebilir |
| Renkler coğrafi bölgelere göre pastel | Harita kolay okunur; yazı karşıtlığı ölçülerek seçildi |

Denemede yakalanan hata: bazı il adları sol üst köşeye yazılıyordu. Test eklendi.

### Gerçek veri (kullanıcı isteği)

`npm start` Google anahtarı varsa gerçek veriyle açılır; uydurma veri yalnızca `--ornek` ile ya da anahtar yokken görünür. Claude anahtarı yokken "Burada bunu ye" yazılmaz, onun yerine Google özetinin yemekten söz eden cümlesi olduğu gibi gösterilir. Kural koyup yemek seçmedik: basit yöntem test setinde %27,8'de kalmıştı.

### Sıralama ve süzme (kullanıcı isteği)

Önerilen, en yüksek puan, en çok yorum ve puan alan (Google ikisini tek sayı olarak verir), en yakın, en uygun fiyat; uzaklık ve puan süzgeci. Yeniden sıralama ekranda yapılır, Google'a yeni istek gitmez. Yakınlık, seçilen ilçe merkezine ya da yazılan semte göre ölçülür.

### Bütçe bölümü (kullanıcı isteği)

Google'ın kişi başı aralığı bütçeyle karşılaştırılır: üst sınır da içindeyse "Bütçenize uyar", yalnızca alt sınır içindeyse "Seçtiğinize göre yetebilir". Fiyatı bilinmeyen mekân tahmin edilmez, kaç tane olduğu yazılır. Yemekler restoranın kendi menüsünden okunur; menüsü ya da fiyatı olmayan mekânda liste çıkmaz.

### Yemek kartları (kullanıcı isteği)

Pluxee, Setcard ve Multinet'in üye iş yeri arama sayfaları var, ama uygulamalara açık bir liste bulunamadı. Listeleri toplu çekmedik. Bilgi kullanıcının işaretinden, yoksa restoranın ana sayfasında ya da Google özetinde kartın adının geçmesinden gelir. "Geçiyor" ile "sitesinde yazıyor" ayrı gösterilir. Pluxee'nin eski adı Sodexo da aranır.

### Yeni ad ve logo (kullanıcı isteği)

Uygulamanın adı "Ne Yesem"den "Karnım Zil Çalıyor"a değişti. Logo elle yazılmış bir SVG. İki deneme (düz karikatür, yuvarlak amblem) elendi; kullanıcının örneğindeki kalın çizgili maskot tarzı seçildi. Örnek tescilli bir marka olduğu için karakteri, renkleri ve yerleşimi kopyalanmadı: bizim adamımız önlüklü ve bıyıklı, elinde zil ve çatal var. Hareketi azaltma ayarı açık olan bilgisayarlarda durur. Önceki bölümlerde geçen "Ne Yesem" aynı uygulamadır.

### Yeni video

Senaryo onaylandıktan sonra video yeni ad, logo ve harita akışıyla yeniden üretildi: 49 saniye, 8 sahne, HyperFrames. Müzik ve zil sesi kodla üretilir. Ekranlar yalnızca örnek veridendir; süre, ses düzeyi ve 20 kare kontrol edildi.

### Son ad: Dombili; seslendirme ve ikinci video (kullanıcı isteği)

Ad "Karnım Zil Çalıyor"dan "Dombili"ye değişti; logodaki adam aynı, yazısı yenilendi. Önceki bölümlerdeki adlar aynı uygulamadır.

Videoya Türkçe seslendirme (Supertonic 3, bilgisayarda çalışır; Windows'un kurulu sesi yapay bulunduğu için değiştirildi), klik ve tuş sesi eklendi. Müzik konuşma sırasında kısılır. Sahneler artık konuşma süresine göre `video/yap.js` ile dizilir. Gerçek verili ikinci video `npm run gercek` ile üretilir ve yalnızca `data/private/video/` içinde kalır: Google yanıtları depoya konmaz.

### Kendi sesiyle seslendirme (kullanıcı isteği)

Kullanıcı videoyu kendi sesiyle anlatmak istedi. `video/kayit.js` cümleleri tek tek kaydettirir (`npm run kayit`), `--yerlestir` seçeneği videoya hazırlar. Ham kayıtlar `data/private/sesim/` içinde kalır; depoya yalnızca bitmiş video girer.

### Gerçek verili video depoda (kullanıcı kararı)

Kullanıcı gerçek verili videonun kendi sesiyle GitHub'da yer almasını istedi: `docs/demo-gercek.mp4`. Önceki "yalnızca örnek veri" kararı yalnız bu video için değişti; veri dosyaları, testler ve ekran görüntüleri uydurma kalır. Yayından önce karelerde anahtar, adres ve kayıtlı konum olmadığına, uzaklıkların ilçe merkezinden ölçüldüğüne bakıldı. Claude anahtarı olmadığı için bu videoda yemek önerisi ve soru kutusu yoktur; onları örnek verili `docs/demo.mp4` gösterir.
