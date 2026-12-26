# Ön kayıt — "Yavaş gelirse al", itkinin süresi büyük harekete göre (26.12.2026)

**Durum: kullanıcı onayladı (26.12.2026: "ölçümü başlat").** Tanım ve eşikler orkestratörün. Bu dosya commit edildiğinde aşağıdaki soruların hiçbiri hesaplanmamıştı; yeni dönem verisi
yalnız indirildi (mum sayısı görüldü). Tanım değişmez (değişirse tarihli not + neden).

## Nereden çıktı (görülmüş veri, kanıt sayılmaz)
- 25.12 ölçümü (`on-kayit-hoca-kontrol.md`) itkiyi son ZigZag bacağı saydı: yavaş − hızlı +0,136R, %95 aralık −0,070 … +0,339, geçmedi. Ders bütün 5'li hareketin süresini sayar.
- Teknik analist (26.12): kesişimlerin yaklaşık %40'ında itki daha büyük bir bacağın parçası; küçüğe göre yavaş, büyüğe göre hızlı kartlar var.

## Veri
- **Yeni dönem (asıl sınav):** Bybit USDT vadeli, 1H, 01.01.2021 – 05.01.2024; bugün işlem gören ve 01.01.2023'ten önce listelenmiş 122 kripto vadelinin tamamı (hacme bakılmadı). Dalga
  kuralları bu dönemde hiç denenmedi. 4H, 1H'den toplanır.
- **Bilinen dönem (yalnız yön kontrolü):** 25.12 ölçümünün OKX verisi, 06.01.2024 – 21.12.2026, 49 coin.
- Kurulum, giriş, stop, hedef, maliyet ve sıra 25.12 ölçümüyle aynı kod (`hoca-kontrol.mjs` `seriKos`).

## Soru 1 (tek birincil test)
Etiket dolum anında, yalnız önceki 500 mumla: büyük itki `buyukItki` (`src/scan/hoca.js`; ZigZag'ın üst derecesinde aynı uçta biten, log boyu itkinin en az 1,25 katı bacak) varsa onun, yoksa
küçük itkinin süresi. **Yavaş:** itki ucundan doluma geçen süre ≥ bu süre.
- **Geçer:** yeni dönemde yavaş − hızlı net R farkının güne göre bloklu %95 aralığının alt ucu > 0 · hedge'li fark > 0 · yeni dönemin iki yarısında da (işlem medyanı) yavaş > hızlı ·
  bilinen dönemde fark > 0. Grup başına n ≥ 100, yoksa **sonuçsuz**. Diğer her durum → **geçmedi**.
- Geçerse de aday. Tek başına giriş kuralı olması için yavaş grup ayrıca `verdictOf` sıkı ölçütünü sağlamalı.
- Yazılı beklenti: fark küçük ve sıfırdan ayırt edilemez.

## Soru 2 (ayrı, okuma kuralı): "A 3'lüyse 0,886'dan dönen dalga B'dir"
Hasan'ın sözü (26.12): "kesinlikle B'dir". Ders 4: "0.886'ya tıklayıp dönüyorsa %90 orası B."
- An: ZigZag (k 2 ve 3; 1H ve 4H) art arda dört dönüş P0-P1-A-B, B'nin onaylandığı mum. İtki ≥ 3 ATR, A itki başını kırmaz, B itki ucunu geçmez. **0,886 bandı:** B, A'nın log olarak 0,87–0,95'i.
- A'nın içi `belirginSayim` ile (4H'de 1H mumlar, 1H'de kendisi). **3'lü:** üç parça ya da kuralı bozuk beş parça (itki olamaz). **5'li:** kurallı beş. Diğerleri sayılmaz.
- "B'ydi": fiyat itki ucunu aşmadan A'nın sonuna indi (C geldi). En çok 300 mum; aynı mumda ikisi birden → aleyhte. Hiçbiri olmadıysa an sayılmaz.
- Karşılaştırma: aynı uzaklıklarda yönsüz bir fiyatın beklenen oranı (itki ucuna uzaklık / toplam uzaklık).
- **Bilgi taşıyor** denmesi için: yeni dönemde (gerçekleşen − beklenen) %95 alt ucu > 0 ve bilinen dönemde > 0. "Kesin" ya da "%90" sözü ayrıca ham orana bakılarak söylenir. Her sonuçta yalnız kart
  metnini etkiler; giriş kuralı olmaz.

## Bilgi satırları (karar vermez)
Eski tanım yeni dönemde; üç grup (yavaş / tartışmalı / hızlı); büyük itki var / yok; 1H ↔ 4H; long ↔ short; diğer B bantları ve A 5'li; C'nin 1,272'ye ulaşma oranı.

## Bilinen sınırlar
Yeni dönemde bugüne kadar yaşayan coinler var (batmışlar yok). Borsa farklı (Bybit ↔ OKX). Fonlama sabit varsayıldı, 2021'de daha yüksekti. Coinler birlikte oynar (gün bloku bunu kısmen karşılar).
