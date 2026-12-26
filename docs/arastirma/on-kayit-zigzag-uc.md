# Ön kayıt — ZigZag geç onay düzeltmesi (26.12.2026)

**Durum: kullanıcı onayladı (26.12.2026: "Evet, ölçümü yap").** Bu bir hata düzeltmesinin etkisidir, yeni kural arayışı değil. Bu dosya commit edildiğinde hiçbir getiri hesaplanmamıştı;
yalnız BTC ve HYPE'ta plan, kurulum ve dönüş SAYISI görüldü (düzenek denemesi). Tanım değişmez (değişirse tarihli not + neden).

## Hata
`src/core/zigzag.js`: ATR küçülürken bir dönüş, ucundan birkaç mum sonra onaylanabilir. Kod karşı ucu onay mumundan aramaya başlıyor, aradaki daha uç mumu atlıyor. Sonuç: A gibi noktalar gerçek
uç olmuyor. Ayrıca canlıdaki geçici uç (`zigzag`) ile geçmiş koşudaki (`pivotsAsOf`) aynı anda farklı olabiliyor. Düzeltme: arama uçtan sonraki ilk mumdan başlar (`zigzagUcDuzelt`,
varsayılan kapalı). Sabit eşikli sayımlar (alt dilim dalga sayımı, büyük itki) etkilenmez.

## Veri
- **Fi kartları:** kesişime kör limit, `seriKos` (1H + 4H), 25.12 ve 26.12 ölçümleriyle aynı kod ve maliyet. 2021–2023 Bybit 122 coin + 2024–2026 OKX 49 coin.
- **Bot:** 4H motoru (`simulateWithExtras`) → `sweep.mjs` "canlıya eşit (bugün)" satırı (gerçekçi sıra 1H, komisyon ve kayma dahil). 06.01.2024 – 21.12.2026, OKX 49 coin; ayrım 2/3.
  15m mumu yok: çoklu dilim uyumu 1H + 4H ile bakılır, short'lar canlıdan az çıkar; iki hesapta da aynı.

## Karar (iki birincil satır: Fi kartları iki dönem birlikte · bot bütün dönem)
Ölçü: dolan işlemlerin ort. R farkı (düzeltilmiş − eski), güne göre bloklu bootstrap %95 aralığı.
- **Zararsız:** alt uç > −0,03R. **Zararlı:** üst uç < 0. **Belirsiz:** diğer.
- İkisi de zararsız → öneri: düzeltmeyi aç. Biri zararlı → öneri: açma, nedenini ara. Belirsiz varsa sayılar kullanıcıya verilir; öneri yalnız doğruluk gerekçesine dayanır ve öyle yazılır.
- Hiçbir sonuç "kural kazandırıyor" demek değildir. Açma kararı kullanıcınındır.
- Yazılı beklenti: kurulumların %2–6'sı değişir, ort. R farkı sıfırdan ayırt edilemez.

## Bilgi satırları (karar vermez)
Atlanan uç sayısı (eski / düzeltilmiş) · örtüşen kurulum, plan ve sinyal sayısı · hedge'li fark · eğitim / doğrulama · long / short · dönemler ayrı.

## Bilinen sınırlar
Veri daha önce görüldü (bot satırı 2024–2026, kartlar iki dönem); burada iki hesap aynı veride karşılaştırıldığı için seçim yanlılığı küçük. Bugünün coinleri. Bot satırı tarayıcının tarihî kopyası, canlı
kaydın kendisi değil.
