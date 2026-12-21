# Ön kayıt — Elliott hocasının yöntemi: onaylı giriş ve 4. dalga (21.12.2026)

**Durum: ONAYLANDI (kullanıcı, 21.12.2026 — "Onayla, başlat"). Bu dosya commit edildiğinde ölçüm yapılmamıştı.** Tanım / eşik değişmez (değişirse tarihli not + neden).
Kaynak yöntem: `elliott-hoca` skill'i (Ders 1–8 özeti). Soruyu kullanıcı açtı (21.12: "önce bir backtest yapsak mı"), tanımlar orkestratörün.

## Nereden çıktı (görülmüş veri — kanıt sayılmaz)
- Yöntemin çekirdeği (itkinin 0,618'i × A'nın 1,272 uzantısı, kör limit) zaten ölçüldü ve kapandı: `fib_cluster_*`, `w3_zone*`, `zigzag_c`,
  `expanded_flat_c`, `ending_diagonal*`, iç dalga sayımı (`references/bulgular.md`). Bunlar YENİDEN ÖLÇÜLMEZ.
- Ölçülmemiş iki mekanizma kaldı: (K1) bölgeye değince değil, dönüşün ilk 5'lisinden sonra girmek; (K2) 4. dalgayı 0,382'den almak.
- 21.12 ADA long'u K2 tipiydi ve stop oldu; tek işlem, kanıt değil.

## Soru ve beklenti
K1 ve K2, maliyetten sonra iki dilimde de kenar veriyor mu? Yazılı beklenti: hayır; akraba ailelerin hepsi ≈ 0 ya da eksi.

## Veri ve kurulum
- OKX USDT sürekli vadeli, bugünün hacimde ilk 50 coini, son 36 ay, yapı 4H, onay ve dolum sırası 1H. Zamanla 2/3 eğitim, 1/3 doğrulama.
- Komisyon %0,05 + kayma %0,05, fonlama %0,01 / 8 saat, `fillBarTp: 'lower'` (1H). Long ve short birlikte. Fib'ler log ölçekte (hocanın ayarı).
- Pivotlar yalnız o ana kadar onaylı ZigZag'dan (`pivotsAsOf`), ks 2 / 3 / 4. Aynı coinde açık işlem varken yeni sinyal yok.
- **K1 onaylı giriş:** kurulum `fib_cluster_g` ile aynı (4H). Fiyat bölge ortasına değer, itkinin başı kırılmaz; en geç 10 adet 4H mum içinde
  uçtan itibaren 1H'de (ZigZag 2 ATR) 5 bacaklı dönüş görülür (3 en kısa değil; 4, 1'in alanına girmez; 2, başlangıcı geçmez).
  Limit bu 5'linin 0,618'i, stop dönüş ucunun 0,2 ATR (1H) ötesi, TP1 itki ucu, TP2 itkinin −0,236'sı. Limit 24 saat geçerli.
- **K2 4. dalga:** 4H 0-1-2-3 onaylı (2, 0'ı geçmez; 3 ≥ 1,618 × 1; 3, 1'in ucunu geçer). Limit 2→3'ün 0,382'si, stop 0,5'inin 0,2 ATR (4H)
  ötesi, tek hedef 2→3'ün −0,236'sı. 1'in alanına giren giriş ya da stop elenir. Limit, 2→3 süresi kadar geçerli (en çok 20 mum).
- İkisinde de stop uzaklığı ≥ %1 ve hedefte RR ≥ 1,7 (yöntemin alt sınırı); sağlamayan plan alınmaz.

## Geçme ölçütü (iki birincil test: K1, K2)
- **Geçer (aday):** eğitimde ve doğrulamada ort. R > 0, PF > 1,1, hedge'li R > 0, dilim başına n ≥ 100, en iyi ay atılınca da artı.
- n < 100 → **sonuçsuz**. Diğer her durum → **geçmedi**, başka eşik denenmez.
- Geçerse bile canlı kural değil: tarayıcıda gölge etiket + ileriye dönük kayıt.

## Bilgi satırları (karar vermez, seçim yapılmaz)
- Yön ayrımı (long / short); "yavaş geliş" (düzeltme süresi ≥ itki süresi) ↔ hızlı geliş.
- Plasebo: aynı coin, yön, stop % ve hedef R ile rastgele zamanda giriş.
- K1 kurulumlarında kör limitin (`fib_cluster_g`) aynı dönem sonucu.

## Bilinen sınırlar
- Hocanın göz kararı sayımı (senaryo puanı, alternatif sayım, RSI, kanal) kodlanmıyor; ölçülen, yöntemin kodlanabilir iskeletidir.
- Dönem akraba ailelerin gördüğü veriyle örtüşüyor ve evren bugünün coinleri (hayatta kalma yanlılığı) → geçse de yalnız aday.

## Not (21.12.2026, koşudan önce; kodlarken netleşen ayrıntılar)
- Kod: `backtest/lab/elliott-hoca.js` (saf kurallar), `backtest/lab/elliott-hoca.mjs` (koşu). 4H mumlar 1H'den toplanır.
- K1: kesişim `fibClusterOf` ile, log fiyat üzerinde. Kurulum görüldükten sonra bölgeye değme için en çok 20 adet 4H mum beklenir; bu sürede
  itki ucu aşılır ya da itki başı kırılırsa iptal. Değdikten sonra en uç nokta yenilenebilir; 5'li, uçtan sonraki 40 saat içinde onaylanmalı,
  değmeden sonra en çok 80 saat. 5'li onaylandığında itki ucu zaten aşılmışsa plan yok. RR ≥ 1,7 TP1'e göre. En çok 480 saat tutulur.
  Simülasyon 1H'de; dolum mumunda hedef sayılmaz (alt TF yok, kötümser).
- K2: plan yalnız 3'ün ucu onaylandığı mumda ve fiyat 0,382'ye henüz değmemişken verilir. Dolmadan 3'ün ucu aşılırsa iptal. Simülasyon 4H,
  dolum mumu sırası 1H'den; en çok 120 mum tutulur.
- "Yavaş geliş": K1'de itki ucundan bölgeye değmeye, K2'de 3'ün ucundan doluma geçen süre ≥ itkinin (0→1 ya da 2→3) süresi.
- Plasebo: işlem başına 10 rastgele an (aynı coin, aynı dilim, sabit tohum), piyasa girişi, aynı stop % ve aynı hedef R'leri.
- **K1g (yalnız bilgi, karar vermez; koşudan önce eklendi):** rastgele yürüyüşle yapılan kod denemesinde K1'in 5'li onayı çok seyrek çıktı (n < 100
  riski). K1 tanımı değişmedi. Ek satır: kesişim şartı olmadan, onaylı itkinin (≥ 3 ATR) yalnız 0,618'ine değme + aynı 5'li onay ve aynı plan.

## Sonuç (21.12.2026; `docs/backtest/elliott-hoca.json`, kod 37509a580, 49 coin, bölünme 26.12.2025)
| Satır | Eğitim ort. R / PF (n) | Doğrulama ort. R / PF (n) | Hedge'li eğ / doğr | Karar |
|---|---|---|---|---|
| **K1 onaylı giriş** | – (0) | – (0) | – | **sonuçsuz** (işlem oluşmadı) |
| **K2 4. dalga 0,382** | −0,164 / 0,81 (317) | +0,454 / 1,63 (217) | −0,113 / −0,059 | **geçmedi** |
| K2 plasebo (bilgi) | −0,015 / 0,98 (3170) | +0,038 / 1,05 (2170) | −0,089 / −0,012 | – |
| K2 yavaş geliş (bilgi) | −0,353 / 0,62 (22) | −0,763 / 0,21 (19) | −0,029 / −0,565 | – |
| K1 kurulumlarında kör limit (bilgi) | −0,172 / 0,78 (130) | +0,112 / 1,17 (88) | −0,130 / −0,040 | – |
| K1g yalnız 0,618 + 5'li (bilgi) | +1,286 / 3,65 (11) | −1,044 / 0 (1) | +0,331 / −1,031 | – |
- K1: 2494 kurulum, 329 değme; uçtan sonra 5 bacak oluşan 15'inin hepsi kuralı bozdu (4, 1'in alanında). K1g'de 7361 değmeden 51'i 5'li (%0,7).
- K2 doğrulama artısı BTC düşüşündeki short'lardan (short +0,73R, hedge'li −0,19R); eğitimde aynı short'lar −0,37R.
- Bağımsız 1H yeniden oynatma ort. R'yi doğruladı (−0,164 / +0,456R). BTC bacağı saatlik mumla tutulunca hedge'li R +0,022 / +0,036: yine ≈ 0;
  karar değişmez (eğitim ort. R eksi). Başka eşik denenmez.
