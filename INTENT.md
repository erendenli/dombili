# INTENT: Dombili

> Durum: 27 Aralık 2026 tarihinde onaylandı

## Problem

Oturduğum ya da bulunduğum yerde etrafımda yemek yenecek nereler var, en iyi yiyecekleri neler, menüleri ne, kaç kişi puanlamış, bunları tek yerde görmek istiyorum. Asıl merak ettiğim, yorumlarda en iyi denen yemek ya da ürün. Bugün bunun için mekân mekân dolaşıp yorum okumak gerekiyor.

## Kimin için

Günlük hayatında "nerede, ne yesem?" diye düşünenler. İlk kullanıcı benim.

## Ne yapmalı

1. Verdiğim noktanın çevresindeki (varsayılan 5 km) yüksek puanlı ve çok yorumlu mekânları göstermeli: puan, puanlayan sayısı, uzaklık.
2. Her mekân için yorumlarda en çok beğenilen yemeği "Burada bunu ye" diye en üstte söylemeli.
3. Yorumlardaki şikâyetleri kaynakta varsa göstermeli, yanına Google yorumlarının bağlantısını koymalı.
4. Menüyü ve fiyatı bulabiliyorsa kaynağıyla göstermeli. Bulamıyorsa "bulunamadı" demeli, tahmin yazmamalı.
5. "Yakında iyi lahmacun nerede?" gibi soruları Türkçe yanıtlamalı.
6. "Gittim", "Gitmek istiyorum" ve "ne yedin, beğendin mi?" yanıtlarımı hatırlamalı, sonraki önerilerde kullanmalı.
7. Mekânları yemek türüne göre gruplamalı ve filtrelemeli.
8. Her önerinin yanında Google Haritalar bağlantısı olmalı.

## Nasıl çalışmalı

- Mekân bilgisi Google'ın resmi servisinden alınır. Google sayfalarından toplu veri çekilmez.
- Google'ın verdiği yorum özeti kullanılır. "Bu yemeği kaç kişi övdü" sayısı elde edilemez ve uydurulmaz.
- Ev adresim gönderilmez, aramada yaklaşık bir nokta kullanılır. Konumum, zevkim ve gittiğim yerler yalnızca bilgisayarımda durur.
- Herkese açık depodaki veri dosyalarında yalnızca uydurma mekânlar ve yorumlar bulunur; gerçek mekânlar yalnızca bir demo videosunda görünür. Başkası uygulamayı anahtar almadan bu örnekle deneyebilir.

## Kapsam dışı

- Sipariş vermek, rezervasyon yapmak, ödeme almak.
- Google'a ya da başka bir yere yorum yazmak.
- Bütün Türkiye'yi listeleyen bir mekân rehberi olmak.
- Üyelik ve başkalarıyla paylaşım.

## İşe yaradığını nasıl anlarız

Doğru yanıtları önceden bilinen, uydurma mekân ve yorum özetlerinden oluşan bir test setiyle ölçülür:

| Ölçü | Hedef |
|---|---|
| En beğenilen yemeğin doğru bulunması | en az %90 |
| Kaynakta geçmeyen bir yemeğin önerilmesi | 0 |
| Şikâyet edilen yemeğin "bunu ye" diye önerilmesi | 0 |
| Olmayan fiyatın uydurulması | 0 |
| Kaynak bağlantısı olmayan öneri | 0 |

Aynı set, yorumlarda adı en çok geçen yemeği seçen basit bir yöntemle de ölçülür ve iki sonuç karşılaştırılır.
