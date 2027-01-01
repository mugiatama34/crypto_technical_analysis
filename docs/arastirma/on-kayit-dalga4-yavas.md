# Ön kayıt — 4. dalga, yavaş geliş şartıyla (01.01.2027)

**Durum: kullanıcı isteği (01.01.2027: "sistem 1. dalga gibi düşünmüş ama 4. dalga bu … bunu da hesaba katabilir miyiz?").** Tanım ve eşikler orkestratörün.
Bu dosya commit edildiğinde aşağıdaki soruların hiçbiri hesaplanmamıştı. Tanım değişmez.

## Nereden çıktı (görülmüş veri, kanıt sayılmaz)
DOGE 15m, 01.01.2027: fiyat 2→3'ün 0,382–0,5 aralığından döndü ve −0,236'yı geçti; Fi'nin 0,618 girişi dolmadı. Tek kazanan örnek.
21.12'de ölçülen 4. dalga kuralı (K2, 4H, 2024–2026) geçmedi (−0,164R / +0,454R). O kural limiti en çok 20 mum bekletiyordu; dersin "yavaş gelsin" şartı
(düzeltme en az 3. dalga kadar sürsün) çoğu zaman bu süreye sığmaz. Yavaş gelen alt küme o ölçümde n 22 / 19 idi: sonuçsuz.

## Veri
- **Asıl sınav:** Bybit 2021–2023, 122 coin, 1H + 4H (`eski-veri.mjs`). 4. dalga bu veride hiç bakılmadı.
- **Yön kontrolü:** OKX 2024–2026, 49 coin, 1H + 4H (4H kısmı 21.12'de görüldü).

## S1 (birincil) — kurulum kazandırıyor mu
- Onaylı dört dönüş 0-1-2-3 (ZigZag 2, 3, 4 ATR). Şekil şartları `src/ew/wave4.js` ile aynı: 2, 0'ı geçmez; 3, 1'in ucunu geçer; 3 ≥ 1,618 × 1; giriş ve stop 1'in alanına girmez.
- Giriş 2→3'ün 0,382'si, stop 0,5'inin 0,2 ATR ötesi, hedef 1 = 3'ün ucu, hedef 2 = −0,236 (log). Stop ≥ %1 ve hedef 2'de RR ≥ 1,7.
- Onay anında fiyat 0,382'ye değmemiş olmalı. **Yavaş geliş şartı:** 3'ün ucundan 0,382'ye değmeye kadar geçen süre ≥ 2→3'ün süresi; daha erken değerse işlem yok.
- Limit 3 × (2→3) mum, en çok 200. 3'ün ucu dolmadan aşılırsa iptal. Aynı 2→3 bir kez sayılır. Yarısı hedef 1'de + başa baş; maliyet, kayma, fonlama öbür Fi ölçümleriyle aynı.
- **Ölçüt:** 2021–2023'ün ilk 2/3'ünde ve son 1/3'ünde ort. R > 0, PF > 1,1, hedge'li R > 0 ve 2024–2026'da ort. R > 0 → **geçti (aday)**. Dilim başına n < 100 → **sonuçsuz**. Diğer → **geçmedi**.

## S2 (ikincil) — "bu 4. dalga" demek dönüşün yerini söylüyor mu
- Her onaylı 2→3 bacağında (en az 3 ATR) fiyat 0,382'ye değdiyse: önce 3'ün ucunu mu aşıyor, yoksa 0,618'e mi iniyor (0,382'den sonra)?
- İki grup: önündeki dönüşlerle 0-1-2-3 şekline uyanlar (S1'in şekil şartları; stop ve RR şartı yok) ↔ uymayanlar.
- **Ölçüt:** "0,618'e inmeden 3'ün ucunu aşma" oranı farkı; 2021–2023'te güne göre bloklu bootstrap %95 aralığının alt ucu > 0 ve 2024–2026'da fark > 0 → **ayırıyor**; n < 100 → sonuçsuz; diğer → **ayırmıyor**.

## Bilgi satırları (karar vermez)
S1: hızlı gelenler (şart olmasaydı) · tek hedef −0,236 · stop %0,6–1 arası · 1H ↔ 4H · long ↔ short. S2: yalnız yavaş gelenler.

## Bilinen sınırlar
15m ölçülmez. Makinenin sayımı gözle yapılan sayım değildir. Yalnız bugüne kadar yaşayan coinler.
