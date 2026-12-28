# Ön kayıt — Stop kanal çizgisinin ya da itki başının arkasına (28.12.2026)

**Durum: kullanıcı isteği (28.12.2026: "bir kanalın içinde hareket ediyorsa o kanalın da kenarlarını ya da orta noktasını dahil etmeliyiz … Bir bak bakalım").
Ayrı bir ölçüm onayı alınmadı; tanım ve eşikler orkestratörün. Bu dosya commit edildiğinde sonuç görülmemişti; yalnız stopu değişen işlem sayısına bakıldı (`--say`)
ve betik iki coinle çalıştığı görülecek kadar denendi (sonuç basılmadı).** Tanım değişmez.

## Nereden çıktı (görülmüş veri, kanıt sayılmaz)
ATOM 4H long kurulumu (giriş 0,918, stop 0,891) 28.12'de stop seviyesine tam değdi; sonra 0,899. Elle çizilmiş kanalın orta çizgisi 0,88 dolayındaydı.
Makinenin aynı andaki kanalında orta çizgi 0,916, alt çizgi 0,868: bu kural ATOM'da stopu DEĞİŞTİRMEZDİ (orta girişe yapışık, alt %5'ten uzak).

## Soru ve beklenti
Aynı girişte, aynı dolar riskiyle, stop daha arkaya konursa işlem başına R artar mı? Beklenti: hayır; kurtulan işlemler, küçülen kazançla dengelenir.

## Veri ve kurulum
- `on-kayit-hoca-kontrol.md` ile aynı 1504 dolan işlem (49 coin, 36 ay, OKX, 1H + 4H; komisyon, kayma, fonlama, `fillBarTp: 'lower'`; zamanla 2/3 – 1/3).
- Giriş, TP1, TP2 ve çıkış düzeni aynı; yalnız ilk stop değişir. R yeni stopa göre: risk doları sabit, adet küçülür.
- **T1 kanal:** `tersKanal` (kilitli tanım, dolum mumundan önceki kapanmış mumlar). Orta ve arka çizgiden bugünkü stopun ötesinde olup ona en yakını; stop onun 0,2 ATR arkası.
- **T2 itki başı:** son dibin (short'ta tepenin) 0,2 ATR arkası (derslerdeki "ya da son dibin altı").
- İkisinde de yeni stop girişten en çok %5 (Fi'nin sınırı); sığmayan işlem teste girmez. Test yalnız stopu değişen işlemlerde.
- Sayı (sonuçsuz bakış, eğitim / doğrulama): T1 166 / 110, T2 489 / 410.

## Geçme ölçütü (iki birincil test, ayrı ayrı)
Eşli fark (yeni R − eski R): eğitimde ve doğrulamada > 0, hedge'li R farkı ikisinde de > 0 ve tüm dönemde güne göre bloklu bootstrap **%97,5** aralığının alt
ucu > 0 → **geçti (aday)**. Dilim başına n < 100 → **sonuçsuz**. Diğer → **geçmedi**. Geçerse: Fi'de bilgi satırı adayı; stop kendiliğinden değişmez, karar kullanıcıda.

## Bilgi satırları (karar vermez)
Stop olanların kaçı hedef 1'e dönerdi; hedef 1'e varma oranı; medyan stop uzaklığı; 1H ↔ 4H; long ↔ short.

## Bilinen sınırlar
Aynı işlemler başka soruları da gördü. Makinenin kanalı, göz kararı çizilen kanal değil. Kullanıcının erken kâr düzeni (3 kademe) değil, yarım + başa baş ölçülür.

## Sonuç (28.12.2026; `docs/backtest/kanal-stop.json`; ön kayıt commit'i `497d1037d`, koşudan sonra yalnız "Nereden çıktı" cümlesi kişisel bilgi çıksın diye düzeltildi, tanım aynı)
| Test | Eğitim eski → yeni R (n) | Doğrulama eski → yeni R (n) | Eşli fark, %97,5 | Hedge'li fark eğ / doğr | Hedef 1'e varan |
|---|---|---|---|---|---|
| **T1 kanal arkası** | −0,185 → −0,179 (166) | +0,019 → −0,096 (110) | −0,042 (−0,171 … +0,091) | +0,037 / −0,053 | %30 → %40 |
| **T2 itki başı arkası** | −0,141 → −0,085 (489) | −0,105 → −0,127 (410) | +0,020 (−0,041 … +0,088) | +0,060 / −0,003 | %30 → %37 |

- **İkisi de geçmedi.** Kanal arkasında stop olan 192 işlemin 27'si, itki başında 631'in 63'ü hedef 1'e dönüyor; ama stop uzadığı için (medyan %1,75 → %3,43; %2,16 → %3,04)
  aynı dolar riskiyle kazanç küçülüyor ve fark kapanıyor.
- Yeniden koşu eski işlemleri birebir verdi (sapma 0). Ortalamalar dökümden ayrı kodla yeniden hesaplandı, aynı çıktı. Başka tampon ya da eşik denenmez.
