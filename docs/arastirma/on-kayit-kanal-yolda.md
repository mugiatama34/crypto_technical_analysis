# Ön kayıt — Yoldaki kanal çizgisi (27.12.2026)

**Durum: ONAYLANDI (kullanıcı, 27.12.2026: "Evet" — soru: "Maketi hazırlayıp ölçümü başlatayım mı?"). Bu dosya commit edildiğinde etiketin sonuçları
görülmemişti; yalnız etiket sayısına bakıldı (`--say`).** Tanım ve eşikler orkestratörün; değişmez (değişirse tarihli not + neden).

## Nereden çıktı (görülmüş veri — kanıt sayılmaz)
- Arkadaşın ATOM 4H grafiği (27.12): alçalan büyük kanalın içinde long; kanalın üst çizgisi girişle hedef arasında. Tanım bu grafikte denenip ayarlandı.
- 29.10'da ölçülen başka bir soruydu: giriş, İŞLEM YÖNÜNDEKİ kanalın çizgisindeyse iyi mi (iyileştirmedi, `docs/DURUM-arsiv.md`). O yeniden sınanmaz.

## Soru ve beklenti
Girişle hedef 1 arasında ters yönlü kanalın çizgisi duran Fib kesişimi işlemleri, durmayanlardan KÖTÜ mü? Yazılı beklenti: fark sıfırdan ayırt edilemez.

## Veri ve kurulum
- `on-kayit-hoca-kontrol.md` ile aynı: 49 coin, 36 ay, OKX, 1H + 4H, aynı 1504 dolan işlem, aynı giriş / stop / hedef, komisyon, kayma, fonlama,
  `fillBarTp: 'lower'`. Zamanla 2/3 eğitim, 1/3 doğrulama.
- **Etiket (nedensel):** `src/scan/kanal.js` `tersKanal`, dolum mumundan ÖNCEKİ kapanmış son 200 mum (onaylanmış ZigZag dönüşleri, k = 2). Ön çizgi: işlem yönüne
  ters eğimli, araları en az 20 mum olan iki dönüşten geçer, en az 3 dönüş 0,5 ATR yakın, hiçbir kapanış 0,5 ATR'den fazla aşmamış. Arka çizgi: kapanışların
  %95'ini içeride bırakan paralel, en az 2 dönüş ona varmış, genişlik ≥ 4 ATR. Ön çizgi dolum mumuna uzatılır.
- **Yolda:** çizginin o andaki fiyatı girişle TP1 arasında.
- Etiket sayısı (sonuçsuz bakış): yolda 401 / 290, değil 445 / 368.

## Geçme ölçütü (tek birincil test)
- **"Yolda değil − yolda" farkı** (net R): iki dilimde de > 0, hedge'li R farkı iki dilimde de > 0 ve tüm dönemde güne göre bloklu bootstrap %95 aralığının alt ucu
  > 0 → **geçti (engel)**. Grup ve dilim başına n < 100 → **sonuçsuz**. Diğer → **geçmedi**.
- Geçerse: Fi ayrıntısında uyarı satırı (bilgi); kartı elemez, puana ve bota girmez. Geçmezse: uyarı konmaz, kanal yalnız çizim olur.

## Bilgi satırları (karar vermez, seçim yapılmaz)
TP1 ve TP2'ye varma oranı; kanal var ama yolda değil; hiç kanal yok; çizgi TP1–TP2 arasında; 1H ↔ 4H; long ↔ short.

## Bilinen sınırlar
Aynı 36 ay ve aynı işlemler başka soruları da gördü. Evren bugünün coinleri. Etiket "büyük eğilim ters" bilgisini de taşır: fark çıkarsa çizginin kendisinden mi
eğilimden mi olduğu bu testle ayrılmaz. Ölçülen makinenin çizdiği kanal; hocanın ya da arkadaşın göz kararı çizdiği değil. Kırılımdan sonra giriş ölçülmez.

## Sonuç (27.12.2026; `docs/backtest/kanal-yolda.json`, 49 coin, 1504 dolan işlem; ön kayıt commit'i `5c2efd26f` koşudan önce)
| Satır | Eğitim ort. R / PF (n) | Doğrulama ort. R / PF (n) | Hedge'li eğ / doğr | TP1'e varan eğ / doğr |
|---|---|---|---|---|
| **Çizgi yolda** | +0,005 / 1,01 (401) | 0,000 / 1,00 (290) | −0,065 / +0,014 | %31,9 / %32,1 |
| **Çizgi yolda değil** | −0,070 / 0,91 (445) | −0,011 / 0,98 (368) | −0,088 / −0,109 | %29,7 / %30,7 |

- "Yolda değil − yolda" farkı −0,046R, %95 −0,209 … +0,126 (hedge'li −0,066, −0,192 … +0,067) → **geçmedi**. İşaret beklenenin tersi, ama rastlantıdan ayırt edilemiyor.
- Kullanım: uyarı satırı konmaz; kanal yalnız çizim olabilir. "Yolda çizgi olan daha iyi" diye de okunmaz. Başka eşik denenmez.
- Dört ana hücre (ort. R, PF, hedge'li R) işlem dökümünden ayrı kodla yeniden hesaplandı, aynı çıktı.
