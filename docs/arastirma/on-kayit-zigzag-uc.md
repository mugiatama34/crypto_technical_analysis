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

## Sonuç (26.12.2026; ön kayıt `65549c720` 12:02:02, koşu 12:02:07; `docs/backtest/zigzag-uc.json`)
**Fi kartları: zararlı (çok küçük). Bot: zararsız.** Yazılı kurala göre öneri: düzeltmeyi açma.

| Satır | Eski ort. R (n) | Düzeltilmiş ort. R (n) | Fark, %95 aralık |
|---|---|---|---|
| **Fi kartları, iki dönem (karar)** | +0,002 (5.264) | −0,005 (5.266) | −0,0072 [−0,0139; −0,0004] |
| 2021–2023 | +0,011 (3.760) | +0,003 (3.765) | −0,0079 [−0,0159; +0,0005] |
| 2024–2026 | −0,022 (1.504) | −0,027 (1.501) | −0,0054 [−0,0176; +0,0067] |
| **Bot, canlıya eşit 4H (karar)** | −0,139 (601) | −0,144 (591) | −0,0048 [−0,0176; +0,0072] |
| Bot eğitim / doğrulama | −0,162 / −0,114 | −0,164 / −0,122 | −0,0017 / −0,0079, ikisinde de aralık sıfırı içeriyor |

- Atlanan uç: 746.615 dönüşte 6.786 (%0,9) → düzeltmede 0. Kurulumların %3,8'i, dolan işlemlerin %2,6'sı, bot sinyallerinin %3,8'i değişti (yazılı beklenti %2–6).
- Hedge'li fark kartlarda −0,0054 [−0,0109; +0,0002]: sınırda.
- **Tanım kusuru:** iki koşul aynı anda sağlanabiliyor. Kartlarda alt uç −0,03R payının içinde (zararsız), üst uç da sıfırın altında (zararlı). İhtiyatlı olan yazıldı. Fark pratikte küçük.
- **Betik hatası (koşudan sonra bulundu, düzeltildi):** hüküm 3 basamağa yuvarlanmış uçla veriliyordu; −0,0007 "0" görünüp ilk çıktıda "zararsız" yazdı. Tanım, ham işlemler ve ortalamalar aynı kaldı.
- **Neden (keşif, karar vermez):** eski hesapta dört noktasından biri gerçek uç olmayan 95 işlem +0,33R ± 0,33, yalnız A'sı yanlış olan 74 işlem +0,41R ± 0,39. n < 100, sonuçsuz: "yanlış A daha iyi" denemez, "bu kartlar
  kötüydü" de denemez.
- Bağımsız kontrol: Python'da ayrı yazılan ZigZag 3 coinde aynı sayıları (113 / 81 / 18 atlanan, düzeltmede 0), ayrı bootstrap aynı farkları verdi. 3 ek tohumda kartların üst ucu hep sıfırın altında (−0,0004 … −0,0006).
