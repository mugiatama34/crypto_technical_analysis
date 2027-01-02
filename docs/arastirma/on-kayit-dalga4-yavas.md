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

## Not (01.01.2027, koşudan önce; yalnız okuma ayrıntısı, tanım değişmedi)
- **Süreler** mum sayısıyla. "0,382'ye değme − 3'ün ucu ≥ 3'ün ucu − 2" ise yavaş. Limit süresi onay mumundan sayılır (öbür Fi ölçümleri gibi); alt sınır yok. 3'ün ucunu aşma S1'de motorun kuralıyla (değme yeter).
- **Aynı 2→3** (aynı iki mum) üç ZigZag ölçeğinden hangisinde önce geçerli olursa bir kez. Coin × zaman dilimi başına tek açık işlem; bu, dolum anında bakılır (pozisyon açıkken gelen dolum alınmaz).
- **Aynı hedef / maliyet ayarı:** komisyon %0,05 + kayma %0,05, fonlama 8 saatte %0,01, `fillBarTp: 'lower'` (4H'de 1H ile sıra), en çok 480 (1H) / 120 (4H) mum açık kalır.
- **Dönem ayrımı** zamana göre: 01.01.2021–06.01.2024'ün ilk 2/3'ü ve son 1/3'ü. Üç dilimin (2024–2026 dahil) herhangi birinde n < 100 → sonuçsuz. PF > 1,1 yalnız 2021–2023'ün iki diliminde aranır.
- **S2 şekil şartı** S1'in ilk dört maddesi (giriş ve stopun 1'in alanına girmemesi dahil); yalnız stop ≥ %1 ve RR ≥ 1,7 aranmaz. 2→3 ≥ 3 ATR yalnız S2'de.
- **S2 başlangıcı:** onay anında 0,382'ye değmemiş bacaklar (S1 gibi; yoksa sonuç etiketten önce belli olur). Değmeden 3'ün ucu aşılırsa bacak sayılmaz; süre sınırı yok; veri bitince sonuçlanmamışsa sayılmaz.
  Etiket değme anına kadarki onaylarla verilir. Değdiği mumda 3'ün ucunu da aşan bacak atılır (sıra belirsiz, sayısı yazılır); sonraki bir mumda iki seviye birden varsa 0,618 sayılır.
- **Ek bilgi satırları (karar vermez):** S1'de çakışan işlemler dahil; S2'de onaydan önce 0,382'ye değmiş ama 0,618'e inmemiş bacaklar dahil (sayım onaydan sonra başlar).

## Sonuç (01.01.2027; `docs/backtest/dalga4-yavas.json`; betik `backtest/lab/dalga4-yavas.mjs`; tek koşu)
**S1: geçmedi.**

| Dönem | n | Ort. R | PF | Hedge'li R |
|---|---|---|---|---|
| **2021–2023 ilk 2/3** | 504 | +0,017 | 1,02 | +0,013 |
| **2021–2023 son 1/3** | 497 | +0,067 | 1,09 | −0,046 |
| 2021–2023 hepsi (%90: −0,122 … +0,220) | 1.001 | +0,041 | 1,06 | −0,016 |
| **2024–2026 hepsi** (%90: −0,470 … −0,135) | 366 | −0,298 | 0,65 | −0,215 |

Takılan şartlar: PF iki dilimde de 1,1'in altında, son 1/3'te hedge'li eksi, 2024–2026 eksi. En iyi ay çıkınca iki dilim de eksi (−0,062 / −0,035).
2021–2023'te 11.156 kurulumun 6.163'ü erken değdiği için, 3.823'ü 3'ün ucu aşıldığı için, 124'ü süre dolduğu için düştü; 45'i çakışma.

**S2: ayırmıyor.** "0,618'e inmeden 3'ün ucunu aşma" oranı:

| Dönem | 4. dalga şekline uyan | Uymayan | Fark, %95 |
|---|---|---|---|
| **2021–2023** | %40,8 (n 7.987) | %39,8 (n 28.560) | +1,0 puan (−1,6 … +3,6) |
| 2024–2026 | %38,7 (n 3.330) | %38,2 (n 12.272) | +0,5 puan (−2,5 … +3,5) |

Bilgi satırları (karar vermez), 2021–2023 / 2024–2026 ort. R (n):
- Hızlı gelenler −0,019 (5.605) / −0,005 (2.416); şart olmasaydı −0,009 (6.584) / −0,046 (2.767). Yavaş şartı 2024–2026'da daha kötü.
- Tek hedef −0,236: +0,046 (999) / −0,353 (366) · stop %0,6–1: −0,001 (80) / −0,705 (27), az örnek · çakışanlar dahil: +0,043 (1.046) / −0,306 (373).
- 1H +0,053 (854) / −0,265 (296) · 4H −0,028 (147) / −0,439 (70) · long +0,091 (361) / −0,445 (192) · short +0,014 (640) / −0,137 (174).
- S2 yalnız yavaş gelenler: +4,5 puan (−1,2 … +9,9) / −8,6 puan (−14,5 … −2,4); iki dönem ters yönde.
- **S2, onaydan önce 0,382'ye değmiş bacaklar dahil:** +5,0 puan (+2,7 … +7,3) / +4,8 puan (+2,3 … +7,4). Yani S2 kararı yukarıdaki "S2 başlangıcı" notuna bağlı; öbür okumada ölçüt geçerdi.
  Koşudan sonra bakıldı (karar vermez): bu bacaklarda sayım başlarken fiyat, şekle uyanlarda 3'ün ucuna daha yakın. Uzaklık hesaba katılınca fark +1,5 puan (−0,7 … +3,8) / +1,1 puan (−1,4 … +3,7).

Denetim: dolan 1.367 işlem ham mumlardan ayrı bir kodla yeniden oynatıldı, kazanç / kayıp işareti hepsinde aynı.

## Bağımsız denetim (01.01.2027, ayrı kod; karar ve sayılar değişmedi)
- **S1** 171 coinde Python'la baştan yazıldı: 16.014 kurulumun hepsinde sonuç ve dolum mumu aynı, dolan 1.419 işlemde en büyük R farkı 0,0005. 13 işlem mum mum izlendi, hata yok. Yeniden koşu aynı dosyayı verdi.
  Limit süresi onaydan değil 3'ün ucundan sayılsaydı da geçmezdi: +0,020 (484) / +0,077 (471); 2024–2026 −0,295 (351).
- **Hedge'li R başlangıca duyarlı:** BTC bacağı dolum mumunun kapanışından başlar (repo kuralı). Önceki kapanıştan başlasaydı +0,242 / +0,179; 2024–2026 +0,014. S1 yine geçmezdi: PF ve 2024–2026'nın ham R'si takılıyor.
- **S2** sayıları birebir tuttu. Ama ilk ön kayıt metni harfiyen okunursa (0,382'ye değen her bacak; onaydan önce 0,618'e inenler de 0) fark +14,4 puan (+12,2 … +16,7) / +14,4 puan (+11,9 … +16,9) olur ve ölçüt geçerdi.
  Bu fark öngörü değil: uymayan bacaklar kısa (5,2 ↔ 7,8 ATR), bu yüzden %39'u etiket bilinmeden 0,618'e inmiş (uyanlarda %10). Onayda sonucu belli olmayanlarda, uzaklık düşülünce kalan fark +1,5 (−0,7 … +3,8) / +1,1 (−1,4 … +3,7).
  Yani "ayırmıyor" kararı koşudan önce yazıldığı söylenen nottaki okumaya dayanır; not commit edilmediği için sırası git'ten doğrulanamaz.
