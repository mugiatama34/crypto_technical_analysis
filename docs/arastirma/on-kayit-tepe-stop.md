# Ön kayıt — Stop son tepenin biraz altına (long'da son dibin biraz üstüne) (01.01.2027)

**Durum: kullanıcı isteği (01.01.2027: "Ben normalde son tepenin biraz altına koyuyorum stopu … kontrol edebilir misin, optimize edebilir miyiz?").** Tanım ve eşikler
orkestratörün. Bu dosya commit edildiğinde sonuç görülmemişti. Tanım değişmez, başka tampon denenmez.

## Nereden çıktı (görülmüş veri, kanıt sayılmaz)
AVAX 15m short ve ATOM 4H kurulumlarında Fi'nin stopu (itkinin 0,886'sı + 0,2 ATR) görüldü, sonra fiyat döndü.
Yakın soru 28.12'de ölçüldü: stop itki başının 0,2 ATR ARKASI, 2024–2026 verisinde geçmedi (+0,020R, −0,041 … +0,088).

## Soru ve beklenti
Aynı girişte, aynı dolar riskiyle, stop itki başının hemen ÖNÜNE konursa işlem başına R artar mı? Beklenti: fark ≈ 0.

## Veri ve kurulum
- **Asıl sınav:** Bybit 1H, 2021–2023, 122 coin (`eski-veri.mjs`). Bu veri stop sorusu için hiç kullanılmadı. 1H + 4H Fib kesişimi 0,618 × 1,272 işlemleri (`seriKos`).
- **Yön kontrolü:** OKX 2024–2026, 49 coin (28.12 ölçümünün verisi; yakın soruyu gördü, tek başına karar vermez).
- Giriş, TP1, TP2, yarım + başa baş çıkış, komisyon, kayma, fonlama aynı; yalnız ilk stop değişir. R yeni stopa göre (risk doları sabit, adet küçülür).
- **Yeni stop:** P0 (itkinin başladığı tepe / dip) − 0,1 ATR, yani girişe doğru. Bugünkü stoptan uzaksa ve girişten en çok %5 ise işlem teste girer.

## Geçme ölçütü (tek birincil test)
Eşli fark (yeni R − eski R), 2021–2023: ilk 2/3'te ve son 1/3'te > 0, hedge'li fark ikisinde de > 0, güne göre bloklu bootstrap %95 aralığının alt ucu > 0
ve 2024–2026'da fark > 0 → **geçti (aday)**. Dilim başına n < 100 → **sonuçsuz**. Diğer → **geçmedi**.

## Bilgi satırları (karar vermez)
Stop olanların kaçı hedefe dönerdi; kaçı yeni stopta da kapanırdı; hedef 1'e varma; medyan stop uzaklığı; 1H ↔ 4H; long ↔ short.

## Bilinen sınırlar
15m ölçülmez (bu dönem için veri yok). Yalnız bugüne kadar yaşayan coinler. Kullanıcının erken kâr düzeni değil, yarım + başa baş ölçülür.

## Sonuç (01.01.2027; `docs/backtest/tepe-stop.json`; betik `backtest/lab/tepe-stop.mjs`; eski işlemler yeniden koşuda birebir, sapma 0 / 5.264)
| Dönem | n | Eski → yeni ort. R | Eşli fark, %95 | İlk 2/3 / son 1/3 | Hedge'li fark | Hedef 1'e varan | Medyan stop |
|---|---|---|---|---|---|---|---|
| **2021–2023** | 2.462 | −0,034 → −0,024 | +0,010 (−0,019 … +0,040) | +0,035 / −0,011 | +0,026 / −0,001 | %32,5 → %37,0 | %2,28 → %2,84 |
| 2024–2026 | 993 | −0,088 → −0,076 | +0,013 (−0,026 … +0,051) | +0,031 / −0,010 | +0,045 / −0,016 | %30,7 → %35,1 | %2,26 → %2,81 |

- **Geçmedi.** Stop olan 1.659 işlemin 1.547'si (%93) uzak stopta da stop oluyor, 111'i (%7) hedef 1'e dönüyor. Kurtulanların kazancı, öbür kazançların küçülmesiyle dengeleniyor.
- Zararı da görülmedi: iki yerleşim ayırt edilemiyor. Uzak stop seçilirse adet küçültülmeli. Short'ta fark −0,002R. 15m ölçülmedi.
