# DURUM — tarihli durum günlüğü

Yeni oturumda önce bu dosya okunur (bkz. `CLAUDE.md` → "Devam edelim" protokolü). Her oturum sonunda en ALTA tarihli
kısa bir giriş eklenir. Eski girişler silinmez.

## Güncel durum (14.11.2026 sonu) — önce bunu oku
- **Canlı:** yalnız 4H sinyalleri (kâğıt, "deneme"; `KNIFE_GUARD=1 LIMIT_ONLY=1 SKIP_WEEKEND=1 HTF_TREND=with`, 3 kademe çıkış). Ajanlar 13.11'de
  sıfırlandı (Agresif'in 4H yasağı kodla geçersiz). Momentum kâğıt portföyü 14.11'de sıfırlandı (`MOMENTUM_RESET=2026-11-14`), ilk dengeleme
  16.11; ileriye dönük ara bakış **17.05.2027**. Günlük özette durum satırı; her sinyalde gölge etiket (`shadow`) ve puan dökümü (`bd`).
- **13–14.11 araştırmalarının sonucu (hepsi ön kayıtlı, `docs/arastirma/`):** 4H sinyal düzeninde kenar yok (giriş zamanlaması, giriş biçimi,
  stop, çıkış, coin seçimi, portföy sınırı; kilitli yıl −0,062R) · momentum kanıt eşiğini kıl payı geçmedi (kilitli dönem +%0,90 / hafta,
  aralık sıfırı içeriyor) → ileriye dönük izleme · bilgi taraması (pump, düşüş, günlük sinyaller, yeni listelenen, oynaklık) aday çıkarmadı ·
  fonlama geliri bugünkü oranlarla "zahmetine değmiyor" (%3,6 / yıl) · sahte seviye testi: fib / yuvarlak sayı seviyeleri fazladan tepki
  çekmiyor · trend kuralları (günlük 50 / 200 ve 4H kısa dizilim) geçmedi; **short tarafı hiçbir tanımda kazandırmıyor**.
- **Çalışma düzeni:** model orkestrasyonu (`orkestrasyon` skill'i); yeni hipotez = önce ön kayıt, bağımsız / kilitli veriye tek bakış; doğrudan
  ana dala push.
- **Sıradaki tarihler:** 16.11 momentumun ilk dengelemesi · ~21.11 kullanıcının Deney B CSV'leri · 13.12 short tarafı + gölge etiketler
  (fonlama / açık pozisyon) + "puan v2" + rejim haritasının F1–F3 hipotezleri · 17.05.2027 momentum ara bakışı.
- **Yerel oturuma devir (14.11 sonu):** kullanıcı Mac'inde yerel oturum açacak (bulut oturumu x.com'u açamıyor; fark `CLAUDE.md` "Bulut ↔
  yerel oturum"). (**15.11'de yapıldı, aşağıda**) İlk iş: okunamayan X gönderisi `https://x.com/foodloss_otoko/status/2121632355555397802` — oku, değerlendir; kayda değerse
  `docs/arastirma/notlar-piyasa-yapisi.md`'ye işle. Kod / ölçüm tarafında yarım iş yok; ağaç temiz, testler 432 (430 geçti + 2 todo).
- Testler: son sayı aşağıdaki en son girişte. Eski günlük (24.10–12.11): `docs/DURUM-arsiv.md` (sayıları 13.11 düzeltmelerinden önce, iyimser).

## 13.11.2026 günlüğü
- 13.11 **Haftanın günü çalışması (kullanıcı hipotezi: Pazartesi, hafta sonu "manipülasyonu" sonrası kötü; takvimde Pzt/Per eksi)** — tarama koşusu 13.11 05:25 (giriş gününe göre, dolan işlemler):
  - Temel (1H+4H, tüm planlar, ~5.000/gün): günler arası fark ±0,05R, dilimler arası tutarsız; Pazartesi eğ −0,06 / doğr −0,13R (diğerleri −0,04…−0,13) → **gün etkisi yok**.
  - Canlı 4H düzeni (sıra 1H, ~55/gün): **Pazartesi en iyi gün** eğ +0,14 / doğr +0,13R (hedge'li +0,06 / +0,17) — hipotezin tersi; Per eğ −0,15 / doğr +0,09 tutarsız. n < 100 → sonuçsuz. Karar: gün filtresi kural olmaz.
  - **Veri düzeltmesi:** canlı düzen istatistiklerine 24.10 Cumartesi 00–08 UTC'de eski ayarlarla (hafta sonu yasağı ve yalnız limit devreye girmeden) gönderilen 46 sinyal (36'sı anında doldu, ort. −0,64R) karışmıştı → "Cumartesi girişleri −0,67R" ve 11.11'deki "≤4 s dolan −0,63R" bu yığından şişmişti. Gerçek canlı başlangıç 26.10 00:00 UTC (ilk düzen etiketli sinyal 30.10). Düzeltilmiş canlı (26.10–13.11, 4H): 127 gönderim, 70 kapanış, ort. +0,02R, kazanma %73; dolum ≤4 s n 33 −0,35R · 4–12 s n 24 +0,30R · 12–24 s n 13 +0,45R (tarama doğrulamıyor, izlenecek); giriş günü Pzt n 21 −0,20 · Sal n 12 +0,22 · Çar n 14 +0,35 · Per n 20 −0,17 · Cum n 3 +0,51 (taramayla çelişiyor → gürültü). Sinyal sayfası "Canlı düzen" takvimi 26.10'dan başlatıldı. Testler 213.
- 13.11 **Ajanlar "uyumuyor" (kullanıcı sorusu):** ikisi her tur çalışıyor (lastRun 13.11 06:00) ama AGENT_SOURCE=measured → aday yalnız rejim-Donchian long'ları, o da BTC rejimi "G↑ · şok↑ devam" iken. BTC günlük 06.11'den beri düşüşte ("G↓ · şok↓") → aday yok → Claude çağrısı da yok (kredi harcanmıyor). Son kararlar: Temkinli 05.11 14:00, Agresif 06.11 04:15; son işlemler 28.10 / 06.11. Hesaplar: Temkinli 256,90 (−%14,4), Agresif 268,77 (−%10,4); rejim-Donchian canlı n 2 (INJ, CAP) −1,57R. Momentum short portföyü (ayrı) 280,15 (−%6,6, 21.10'dan beri, 6 pozisyon). Hata yok; seçenekler kullanıcıda (olduğu gibi bırak / AGENT_SOURCE=all / düşüş rejimi için ölçülmüş short adayı araştırması).
- 13.11 **Eklendi: `AGENT_SOURCE=signals`** (kullanıcı isteği: ajanlar Telegram sinyallerini aynı kurallarla, long + short görsün; ölçülmüş Donchian da kalsın). Önceki `measured` modda ajanlar Telegram sinyallerini hiç görmüyordu (yalnız rejim-Donchian long), `all` ise gevşek liste (15m/1H/4H, eşik 60, MTF yok). Kuru koşu (fixture) doğrulandı. Testler 214. **Bekleyen: kullanıcı Variables'ta AGENT_SOURCE=signals yapacak.** Paralel: lab koşusu (Donchian, 24 ay, ilk 30, 1H/4H) G↓ rejiminde short hücresi için.
- 13.11 **3. seçenek sonucu — düşüş rejiminde Donchian short** (lab, 24 ay, ilk 30, 1H/4H, bölünme 18.03.2026, 9.440 işlem): şu anki rejim **G↓ · şok↓ devam short** ham eğ +0,12R (n 289, PF 1,25) / doğr **+0,00R** (n 188, PF 1,01), hedge'li −0,01 / −0,05R → **sıkı ölçüt yok, kenar BTC yönünden**; G↓ · normal short −0,06 / −0,20R. Başka short hücresi de iki dilimde pozitif değil (G↑ · şok↓ devam short eğ +0,49 → doğr −0,38R). Karar: ölçülmüş short kuralı eklenmez. Canlı long kuralı yeniden doğrulandı: G↑ · şok↑ devam long ham +0,41 / +1,04R, hedge'li +0,23 / +0,49R (n 293 / 210). Ajanların short öğrenmesi `AGENT_SOURCE=signals` ile (Telegram düzeni) yürüyecek.
- 13.11 **Sinyal sayfasına kural kitabı + analiz yöntemi tablosu eklendi** (kullanıcı isteği). İlk gözlem (canlı, ~70 kapanış): BTC günlük ↓ iken aileler artıda (FVG +0,27, OB/Breaker +0,30R), ↑ iken çoğu eksi; n küçük, aileler bağımsız değil. Kullanıcı AGENT_SOURCE=signals açtı. **Sıradaki iş `docs/ilerleme.md` §3: ajanları dersleri koruyarak sıfırlama (AGENT_RESET) + "ajan vs sinyal" karşılaştırması** — yeni sohbette. Testler 216.
- 13.11 **Ajan sıfırlama + "ajan vs sinyal" (ilerleme.md §3):** `AGENT_RESET=<etiket>` eklendi — etiket değişince hesaplar `docs/agent/archive/<etiket>/` altına tam arşivlenir (workflow artık arşiv klasörünü de commit eder), 300 $'a döner; dersler (Temkinli/Agresif 10'ar), parametreler, günlük korunur; bir kez çalışır, boş hesap arşivi ezmez, Telegram'a "sıfırlandı" mesajı. Ajan işlemleri kaynak sinyalin `signalKey`'ini taşır; `signals.html` "Ajan vs sinyal" tablosu: aynı sinyalde ajan R / bot R, atlanan sinyallerin R'si, sinyal dışı. Şu an (26.10'dan, sıfırlama öncesi): eşleşen 0, atlanan 71 sinyal +0,02R, sinyal dışı Temkinli n3 −0,74R / Agresif n7 −0,35R. §0 doğrulandı (08:15 logunda "Ajan adayları (canlı sinyal kuralları + ölçülmüş): yok" — o turda uygun 4H plan yoktu). Not: Variables'ta AGENT_MODEL=claude-haiku-5-5, AGENT_EVERY_MIN=60. Testler 220. **Bekleyen: kullanıcı Variables'a `AGENT_RESET=2026-11-13` ekleyecek**; ~30 ajan işleminden sonra karar ölçütü.
- 13.11 Kullanıcı Variables'a AGENT_RESET=2026-11-13 ekledi; dal ana dala birleştirildi (sıfırlama sonraki turda). Karar ölçütü onaylandı, şartla: ~30 işlemden sonra ajan sinyali geçmiyorsa kapatmadan önce iyileştirme potansiyeli birlikte tartışılır.
- 13.11 Sıfırlama gerçekleşti (koşu 43395753656: Temkinli 256,90 $/32 işlem, Agresif 268,77 $/34 işlem → 300 $, 10'ar ders korundu). O koşunun yayını, kuyrukta önceki koşunun commit'iyle rebase çakışmasına düştü (arşiv + sıfırlanmış hesaplar repoya yazılamadı; durum önbellekte doğru). Arşiv `docs/agent/archive/2026-11-13/` sıfırlama öncesi yayından elle kuruldu. Düzeltme: scan.yml yayın adımı `git pull --rebase -X theirs` (çakışmada yeni koşunun üretilen dosyaları kazanır).
- 13.11 **Erken hedef sonrası kalan %20 için iz süren stop (kullanıcı sorusu; tarama 13.11, 12 ay, canlı 4H düzeni, sıra 1H, n 273/282):** mevcut (başa baş → TP2) eğ −0,039 / doğr +0,075R (hedge'li −0,025 / +0,026). Motor `tpScheme: 'be_trail'` (başa baş + en iyi kapanışın k ATR gerisi, `trailActR` aktivasyon, `trailKeepTp2`). 8 varyant: iz 1/2/3 ATR, 2R/3R sonrası, TP2'li → hepsi eğ −0,030…−0,047 / doğr +0,068…+0,088R; en iyi (iz 3 ATR, TP2 yok) mevcuttan +0,009 / +0,009R, hedge'li +0,00. **Fark gürültü düzeyinde (kalan yalnız %20; ≤ 0,015R) → kural olmaz.** Sinyal kartları düzeltildi: erken hedef/TP1 sonrası stop "giriş (başa baş)" gösterilir, plan R'si = kilitli + kalan (ör. BTC 11.11 short: fiyat hareketi +4,53R ama plan +1,47R = 0,56 kilitli + 0,2 × 4,53). Testler 222.
- 13.11 **Erken hedef ızgarası (kullanıcı sorusu; tarama 13.11, 12 ay, canlı 4H düzeni, sıra 1H; erken %1,0/1,2/1,5/1,8/2,0 × kapat %50/70/80, kalan başa baş → TP2):** hiçbir hücre sıkı ölçütü geçmedi (eğitim hepsinde −0,01…−0,06R). Mevcut %1,2/%80: eğ −0,039 / doğr +0,075R (hedge'li −0,025 / +0,026). **Pay:** %50, beş mesafenin beşinde doğrulamada, dördünde eğitimde %80'den iyi ama fark küçük (%1,2: −0,037 / +0,105R, hedge'li −0,013 / +0,051). **Mesafe:** %1,0–1,5 benzer; %1,8–2,0 doğrulamada kötü (%2/%80 +0,013R); %2/%50 tek iki dilimde hedge'li pozitif hücre (+0,009 / +0,007 ≈ 0). Kazanma oranı paydan bağımsız (%1,2'de eğ %69–70 / doğr %78). Okuma: %80 ne kurtarıyor ne zarar veriyor; %50 tutarlı ama küçük üstünlük (15 hücreden seçim). Karar kullanıcıda; kural değişikliği önerilmedi (eğitim eksi).
- 13.11 **Üç kademeli çıkış (kullanıcı sorusu: erken %50 · plan TP1'de %25 · kalan %25 TP2/başa baş; motor `tpMid`/`midPortion`, TP1 erken hedefin içindeyse ara kademe atlanır):** %1,2'de eğ −0,035 / doğr +0,101R (PF 0,88 / 1,46, hedge'li −0,011 / +0,048, maks DD 19,8 / 12,4R); %1,5'te −0,044 / +0,113R (hedge'li −0,016 / +0,037). Karşılaştırma %1,2: %50→TP2 −0,037 / +0,105 (DD 23,9 / 14,5) · mevcut %80→TP2 −0,039 / +0,075 (DD 16,4 / 9,8). Okuma: 3 kademe ≈ %50 düzeniyle aynı R, düşüşü (DD) %50'ye göre ~%17 azaltıyor, %80'den yüksek; sıkı ölçüt yok (eğitim eksi). Karar kullanıcıda. Testler 223.
- 13.11 **3 kademe + TP1 sonrası stop erken hedefe (`midStopToTp1`):** %1,2'de eğ −0,028 / doğr +0,109R (PF 0,91 / 1,50, maks DD 18,3 / 12,4R) — stop girişte kalan 3 kademeden ham +0,007 / +0,008R iyi, DD biraz sığ; ama hedge'li eğ −0,026 (vs −0,011) / doğr +0,053 (vs +0,048) → karışık, fark gürültü düzeyi. %1,5: −0,036 / +0,119R (hedge'li −0,034 / +0,033). Sıkı ölçüt yok. Testler 224. Kullanıcı kararını verecek (mevcut %80 / 3 kademe bayrağı).
- 13.11 **MOTOR DÜZELTMESİ — erken hedefli ölçümler yeniden:** motor "kaçtı"yı (girişten önce hedef görüldü) erken hedefe (%1,2) göre veriyordu; canlı bot özgün TP1'e göre. Erken hedefli tüm taramalar girişten önce %1,2 uzaklaşıp geri gelen işlemleri eliyordu (canlı 4H düzeni n 273/282 → doğru n **430/422**). Düzeltme `plan.missTp` (sweep `rebuild` tp1Pct'de özgün TP1'i yazar). **Canlı 4H düzeninin düzeltilmiş beklentisi: eğ −0,080 / doğr +0,052R (PF 0,73 / 1,24), hedge'li −0,031 / +0,019, kazanma %62 / %74** (önceki −0,039 / +0,075 iyimserdi). Düzeltilmiş çıkış tablosu (eğ / doğr, hedge'li, maks DD):
  - mevcut %1,2/%80: −0,080 / +0,052 · h −0,031 / +0,019 · DD 37,7 / 11,5
  - %1,2/%50: −0,084 / +0,088 · h −0,019 / +0,049 · DD 39,7 / 11,7
  - 3 kademe (%1,2 %50 · TP1 %25 · TP2 %25): −0,069 / +0,083 · h −0,004 / +0,044 · DD 34,0 / 12,1
  - **3 kademe + TP1 sonrası stop erken hedefe: −0,062 / +0,087 · h −0,016 / +0,047 · DD 30,5 / 12,1** (ham en iyi eğitim, en sığ eğitim DD)
  - %1,0/%50: −0,068 / +0,103 · h −0,012 / +0,048 · DD 35,6 / 10,9
  - kalan için iz (1–3 ATR, aktivasyonlu): −0,078…−0,083 / +0,057…+0,069 → mevcuttan ≈ +0,01; %1,8–2,0 kötü.
  - Sıkı ölçüt: hiçbiri (eğitim hepsinde eksi). Ama "%80 kapat" artık en kötüler arasında: daha küçük pay (%50) ve 3 kademe her iki dilimde mevcuttan iyi (fark +0,01…+0,04R).
- 13.11 **Kasım yeniden oynatma** (canlı Kasım 4H sinyalleri, Binance 1H, ücretsiz; 73 sinyal, 13'ü veri yok/uyumsuz, 31 kapanan + 5 açık; canlı kayıtla 25/29 aynı, 4 fark fitil): mevcut −2,50R (ort −0,081) · 3 kademe + stop erken hedefe −1,90R (−0,061); kazanma ikisinde %68. 1–8 Kas −2,74 vs −1,77R · 9–13 Kas +0,24 vs −0,13R. Açıklar (12.11 kapanış): BTC ×2 +1,06 vs +1,35, TAO +0,41 vs +0,66, WIF +0,38 vs +0,60. Fark TP1'e gidip geri dönen 6 işlemden (+0,32…+0,41 her biri); bedel TP1'e varmadan dönen 15 işlemde −0,07…−0,15. Testler 225.
- 13.11 **3 kademe bayrağı eklendi (kullanıcı kararı: seçenek a):** `EARLY_TP`'ye isteğe bağlı `mid` / `midStop` alanları; canlı takip (`trackPlan` 'mid' olayı, `midAt`), R (`finalR` iki kopya), kayıt, Telegram metni, sinyal kartı (stop "erken hedef"), cfg etiketi ("erken %1.2/50 · TP1 25 · stop erkene"), replay. Alanlar yoksa davranış aynı. **Bekleyen: kullanıcı Variables'ta `EARLY_TP={"pct":1.2,"portion":0.5,"tfs":["4H"],"mid":0.25,"midStop":"early"}` yapacak** — yalnız yeni sinyallere uygulanır (açık olanlar eski düzende biter); cfg etiketi değişince denetçi yeni dönem açar. Deneme olarak kaydedilir; değerlendirme n ≥ 30 kapanıştan sonra mevcut düzenin aynı dönemdeki yeniden oynatmasıyla. Ajanlar etkilenmez. Testler 226.
- 13.11 **EARLY_TP 3 kademe canlıda doğrulandı** (10:24 koşusu "Kural seti değişti"; ilk sinyal DOGE 4H short, cfg "erken %1.2/50 · TP1 25 · stop erkene", midPortion 0,25 / midStop early kayıtlı). Temkinli ajan DOGE'u "geç ve zayıf aday" diye geçti.
- 13.11 **Ajan çıkış serbestliği + karşılaştırmalı öğrenme (ilerleme.md §4, adım 1–2):** `AGENT_EXIT=1` (vars. kapalı) → açılışta ajanın `exit` planı (erken %/pay, TP1 payı, TP1 sonrası stop entry/early/keep, iz ATR), `partial` eylemi; botun EARLY_TP'si ajan pozisyonlarına uygulanmaz. Kapanan işleme `botPlan` (aynı sinyalde bot durumu/R), karar ve gözden geçirmeye `vsSignal`. Gözden geçirme düzeni (kullanıcı isteği): her 10 kapanışta ara değerlendirme, kurallar yalnız `strong_finding` + sayısal kanıtla (likidasyon/yanlış stop, aynı hata ≥ 4, aynı sinyallerde botdan ≥ 6 işlemde ≥ 0,5R kötü); 30'da tam. Eski 20 işlem / 7 gün kuralı kaldırıldı. Testler 232. **Bekleyen: kullanıcı Variables'a `AGENT_EXIT=1` ekleyecek.** Adım 3 (bilgi isteği) sonra.
- 13.11 Kullanıcı AGENT_EXIT=1 ekledi. 3. adım hatırlatması: ilk ajan ara değerlendirmesinin (10 kapanış) Telegram mesajına "📌 Hatırlatma … adım 3" satırı eklenir (her ajan için bir kez) + CLAUDE.md açık işler. Testler 233.
- 13.11 AGENT_EXIT=1 doğrulandı (10:38 koşusu env; EARLY_TP 3 kademe de görünüyor). O turda aday yoktu → çıkış planlı ilk ajan kararı henüz yok. **Sonraki oturumda kontrol:** ilk ajan kararında logda "karar hatası" (yeni şema: exit/portion, Haiku) olmamalı; açılan pozisyonun `exit` alanı docs/agent/<profil>.json'da görünmeli.
- 13.11 **Model orkestrasyonu (kullanıcı kararı, maliyet):** `.claude/skills/orkestrasyon/SKILL.md` eklendi; CLAUDE.md sabit kurallara ve README'ye işlendi. Ana oturum planlar/brief yazar/doğrular/commit eder; Opus = orta–yüksek zorluk (gevşek brief), Sonnet = basit–orta (sıkı brief), Haiku = çok büyük veri temizliği (en sıkı brief, sayım kontrolü; kural mekanikse betik). ≤ ~3 araç çağrılık iş delege edilmez; Sonnet 2 denemede tutturamazsa Opus. Actions'taki ajan modelleri (AGENT_MODEL vb.) kapsam dışı. Kod değişmedi (testler 233). Not: en büyük tasarruf, rutin oturumu baştan Opus/Sonnet ile açmak (ana oturum her turda tüm bağlamı kendi fiyatından okur).
- 13.11 **Repo incelemesi (kullanıcı isteği; orkestrasyon: Opus ×2 bot/workflow + ölçüm motoru, Sonnet ×1 envanter; salt-okunur, kod değişmedi, testler 233).** Düzeltme bekleyen bulgular (kullanıcı sırayı seçecek):
  - **H1 (yeniden üretildi) canlı takip hatası — `bot/plan.js` trackPlan:** durum 'active' iken sonraki turda dolumdan ÖNCEKİ mumlar da işleniyor (atlama yalnız `confirmedAt` için var, `filledAt` için yok). Limit long'da dolum öncesi mumların tepesi erken hedefin üstünde olduğundan sahte 'early' → dolum mumunda 'be' yazılıyor. Etki: 26.10'dan beri 72 kapanışın ~15'i bu kalıpta (+4,98R; onlarsız ort. +0,03 → ≈ −0,05R; kesin sayı yeniden puanlama ister). 13.11'deki "geç dolanlar daha iyi (4–12 s +0,30R)" gözlemini de bu açıklıyor. Motor (simulateTrade) ayrı kod → taramalar etkilenmez.
  - **H2 (veride doğrulandı):** bıçak teyidinde giriş kapanışa taşınıyor ama `early` yeniden hesaplanmıyor; `earlyR` `Math.abs` kullanıyor → TIA 29.10 (giriş 0,5492 / erken 0,5338) ve HYPE 03.11 (85,18 / 84,37) long'ları +0,34 / +0,18R yazılmış, gerçekte eksi.
  - **H3 (kod okundu) motor sızıntısı — `backtest/engine.js:53-59`:** bıçak kararı dolum mumunun tamamıyla veriliyor (`approachOf` mumun tam dibini kullanır; aynı mumda stop → 'knife' 0R). Canlıda karar dokunma anındaki yarım mumla → canlı −1R, motor 0R (28.10 replay'inde 33 kayıt, ajan sayımı). Bıçak korumasının ölçülen kazancı kısmen bundan olabilir (iyimser).
  - H4 gönderim mumunun kalanı takipte görülmüyor (`c.time <= sentAt` atlanır; 4H sinyallerin çoğu mum ortasında gidiyor) · H5 sweep "canlı 4H düzeni" canlı kümeyle aynı değil (canlı short kuralı puan ≥ 75/ADX/EMA/rejim ve long puan ≥ 65 taramada yok; sweep minScore 50) · H6 motor varsayılanı hâlâ `fillBarTp:'count'` (temel/SINGLE/araştırmacı varyantları iyimser) · H7 ajan hesabı canlı 15m mumu işleyip `lastTime`'ı ilerletiyor → mumun kalanındaki stop görülmüyor (ajan R iyimser) · H8 scan.yml yayın döngüsü 3 başarısız push'tan sonra başarılı bitiyor (`… && break || sleep 5`) · H9 denetçi sistem metni eski beklentiyle (+0,08R / %79 / "%80 kapat") · H10 günlük özet 'be'/'early'/'knife'/'timeout' saymıyor · H11 `BYBIT_MULT` scan.yml env'inde yok → Variable etkisiz · H12 önbellek kaybında ajan/momentum sessizce 300 $'dan başlar; history'ye `filledAt/earlyAt/knifeAt/fillRes` yazılmıyor · H13 fonlama (`fundingPct8h`) motorda kullanılmıyor · H14 hedge dolum mumunun kapanışından başlıyor.
  - Yapısal: 3 ayrı işlem durum makinesi (motor, trackPlan, ajan hesabı) + `finalR` ×2, `CLOSED` ×3 → H1–H3 bu ayrışmadan; "motor = trackPlan" rastgele yol eşlik testi yok. Coin evreni bugünün hacim sırası (hayatta kalma yanlılığı). Çoklu karşılaştırma uyarısı/güven aralığı yok (~104 sweep varyantı, 66 lab ailesi).
  - Çıkarılabilir: `_tmp_chart_test.html`; ölü bayraklar (SEND_CLAUDE/SEND_WAIT + brain.js, TIME_STOP, MODEL_MIN_PROB/modelGate); lab varsayılan listesindeki kenarsız aileler; 5 adet 3286×1988 PNG (≈ 11 MB → sıkıştır). Maliyet: CLAUDE.md 14,8 KB (7,8 KB'si TradingView/Bybit arayüz notu → isteğe bağlı skill), DURUM.md 91 KB (aylık arşiv), her 15 dk'da ~770 KB'lık 5 dosya commit'i (içerik değişmediyse yazma), ajan karar çağrısı aday değişmediyse atlanabilir; AUDIT_MODEL / RESEARCH_MODEL varsayılanı Opus (Variables değeri görülemedi).
  - Kontrol edilecek: Agresif ajan 08:46 sıfırlamasından beri `lastDecision` yok (Temkinli 10:24'te karar verdi) → Actions logunda "karar hatası" var mı.
- 13.11 **Düzeltme paketi A1–A3 + eşlik testi (kullanıcı onayı; Opus ×3, Sonnet ×1; oturum dalında, ana dala birleştirme bekliyor):**
  - A1 `trackPlan`: tura dolmuş başlayan plan dolum öncesi mumları atlar (`filledBarsOf`; `filledAt` yoksa `activeAt`'e kadar girişe ilk dokunan mum). A2: bıçak teyidinde erken hedef yeni girişe taşınır (`earlyPlanned` saklanır); `finalR` tek kaynak `src/ui/signals-lib.js`, erken R işaretli (TIA 29.10 / HYPE 03.11 artık −0,34 / −0,18R). Geçmişe `filledAt/earlyAt/knifeAt/confirmedAt/fillRes` yazılır. A3 motor: `knifeBar: 'touch'` varsayılan (bıçak kararı dokunma anına kadarki yarım mumla; alt TF varsa oradan), eski davranış `'full'` + sweep varyantı "eski bıçak kararı (tam mum, iyimser)"; sweep bıçak korumalı her varyanta alt TF verir. Yeniden oynatma (`backtest/replay`): 15m sırası + `earlyPlanned`.
  - **Yeniden oynatma (koşu 43420073684, canlı 4H 26.10–13.11, 130 sinyal, 15m sıralı):** kayıt n 72 ort **+0,016R** · düzeltilmiş takip n 58 −0,004R · motor n 74 **−0,087R**. Kayıt ≠ takip 29 kayıt: A1 kalıbı (kayıt 'be' → gerçekte stop) DOGE 26.10 +0,70, ETC 27.10 +0,50, TAO 26.10 +0,52 (takip ve motor ikisi de stop), MAGIC 29.10 +0,46 ve TIA 29.10 (yalnız takip stop); 'stopped→knife' 9 (yeniden oynatma kapanmış mumla karar verir → kayıt −1R doğru); 'be→early' 4 (hâlâ açık); BNB 10.11 kayıt be +0,47 → gerçekte TP2 +0,97; kayıt 'expired' → stop 2 (MEGA 28.10, OL 02.11; neden belirsiz). **Düzeltilmiş tahmin: canlı 4H ort. ≈ −0,04R (yalnız iki ölçümün de doğruladığı düzeltmeler) … −0,11R (hepsi); kayıttaki +0,02R şişikti.** n < 100 → sonuçsuz ama yön 12 aylık taramayla (eğ −0,080) aynı: kenar yok. İnceleme ajanının "15 kayıt +4,98R" sayımı kalıp tahminiydi; yeniden oynatma 5 kayıt doğruladı. history.json kayıtları DEĞİŞTİRİLMEDİ (karar kullanıcıda).
  - **Eşlik testi `tests/parity.test.js`** (800 rastgele yol, sabit tohum): "artımlı = tek geçiş" ve "motor = canlı" yeşil (10 test). 6 gerçek fark `todo` olarak kayıtlı: **MR** (`bot/plan.js` early dalı: 3 kademede stop erken hedefe çekilince seviye `midAt` ÖNCESİ mumlara da uygulanıyor → canlı kayıt kötümser; bugünkü canlı düzende açık) · NB (erkensiz düzende TP1 sonrası canlı stop özgün stopta, motor girişte; canlı düzende etkisiz) · CE (motor teyitli girişte erken hedefi taşımıyor) · K1 (motor dokunma dibini = giriş sayar, bot 15m mumun dibini görür → motor biraz kötümser) · K2 (bot bıçak mumunun kalanındaki stopu görmüyor) · F1 (erkensiz, dolum mumunda TP1 sonra stop). Testler 266 (260 geçen + 6 todo).
  - Bekleyen: ana dala birleştirme (canlı bot hâlâ eski kodla); MR düzeltmesi; sweep yeniden koşusu (bıçak korumasının gerçek katkısı: yeni varsayılan ↔ "eski bıçak kararı" varyantı); A4–A6; denetçi beklenti metni.
- 13.11 **Paket ana dala birleştirildi (kullanıcı onayı) + devamı:**
  - **Tarama yeniden (koşu 43427579548, 12 ay, bıçak kararı düzeltmesi sonrası; eğ / doğr):** canlı 4H düzeni · sıra 1H · %1,2'de %80: **−0,148 / −0,017R** (önce −0,080 / +0,052), PF 0,59 / 0,94, hedge'li −0,105 / −0,057, n 508 / 495 (önce 430 / 422), maks DD 77,5 / 27,9R. 3 kademe + stop erken hedefe (bugünkü canlı): −0,138 / +0,012 (önce −0,062 / +0,087), hedge'li −0,094 / −0,037. %50 kapat: −0,158 / +0,014. Kötümser dolum mumu: −0,180 / −0,085. Sağlama: "eski bıçak kararı (tam mum, iyimser)" varyantı eski sayıları birebir veriyor (+0,015 / +0,104, n 430 / 422) → fark yalnız bu düzeltmeden. **Okuma: düşen bıçak korumasının ölçülen kazancı büyük ölçüde ileriye bakmaydı** (0R sayılan ~78 işlem/dilim artık doluyor, çoğu stop). Sınır: motor dokunma dibini = giriş sayar, canlı bot 15m turda biraz aşağıyı görüp daha sık bıçak der (eşlik K1) → gerçek değer iki uç arasında, "sonra"ya yakın; iki uçta da eğitim eksi → kenar yok. Sıkı ölçüt 1/105 ("aynı yönde ≤ 3 açık" +0,026 / +0,122, n 240 / 169 — iyimser dolum mumu varsayımıyla; sayılmaz).
  - **MR düzeltildi** (`bot/plan.js` early dalı: stop erken hedefe yalnız `c.time > midAt`); eşlik testi todo 6 → 5 (kalan NB, CE, K1, K2, F1). Yeni bulunan, düzeltilmedi (**EL**): `earlyAt` mumu kapanmamışken erken hedef yazılırsa sonraki 15 dk'lık turlar o mumu tümüyle atlıyor (`c.time <= earlyAt`) → aynı mumda sonradan gelen TP1 (mid) / TP2 / girişe dönüş görülmüyor (çoğunlukla kötümser; eşlik üreticisi bu durumu üretmiyor).
  - **Yeniden puanlama katmanı:** `docs/signals/rescored.json` (ham history değişmez) + `applyRescore` (`src/ui/signals-lib.js`); `finalR` `rescored.R`'yi önceler; sinyal sayfası (↻ işareti), denetçi (`bot/review/run.js`) ve haftalık rapor kullanır. Dosyada 4 kayıt (takip ve motor ikisi de doğruluyor): DOGE 26.10, ETC 27.10, TAO 26.10 be → stopped −1R; BNB 10.11 be → done +0,971R. Zayıf kanıtlılar eklenmedi (MAGIC 29.10, TIA 29.10, HYPE 03.11; MEGA 28.10 / OL 02.11 kayıt 'expired' ↔ yeniden oynatma stop).
  - Testler 272 (267 geçen + 5 todo). Dal notu: oturum dalının uzak kopyası (`claude/bold-hopper-gwvtkn`) rebase öncesi eski geçmişte kaldı (zorla push ortamda engelli); içerik ana dalda, silinebilir.
  - **Sıradaki (öneri):** (1) denetçi sistem metni + CLAUDE.md "Canlı ayar" beklentisi güncel sayılarla (A6); (2) K1 (motor bıçak ölçüsünü dokunan alt TF mumunun dibine kadar al → canlıyla aynı) + EL + K2, sonra tarama yeniden → bıçak korumasının net katkısı; (3) A4 ajan hesabı canlı mum hatası, A5 scan.yml yayın döngüsü; (4) karar kullanıcıda: canlı 4H düzeni kâğıtta sürsün mü (kenar yok), bıçak koruması kalsın mı.
- 13.11 **Devam (kullanıcı onayı: canlı 4H düzeni "deneme" olarak kâğıtta sürer):**
  - **Eşlik paketi 2** (Opus): motor `knifeBar: 'lowerBar'` (girişe dokunan alt TF mumunun sonuna kadar; 15m ile canlıyla aynı → yeniden oynatma bunu kullanır; varsayılan `'touch'` kötümser sınır olarak kaldı) · motor teyitli girişte erken hedefi canlıdaki gibi taşır (CE) · bot erken hedef kapanmamış mumda yazıldıysa aynı mumda sonradan gelen TP1/TP2'yi görür (EL) · bot bıçak mumunun kalanında stop geçilirse planı iptal eder (K2). Eşlik testi 1200 yol, açık fark 5 → 2 (NB, F1: erken hedefsiz düzen, canlıda yok). Bilinen kalan fark: erken hedef mumunda sonradan stop → motor/tek geçiş 'stopped', 15m tur 'early→be' (canlı daha doğru; motor biraz kötümser).
  - **Tarama (koşu 43431346650, 12 ay; canlı 4H düzeni, %1,2'de %80, sıra 1H; eğ / doğr):** bıçak koruması YOK −0,124 / −0,001R (n 531 / 514, toplam −65,9 / −0,6R, hedge'li −0,083 / −0,040) · koruma var, kötümser sınır ('touch') −0,132 / −0,018 (n 508 / 495, toplam −66,9 / −9,0R, hedge'li −0,095 / −0,061) · koruma var, iyimser sınır ('lowerBar' 1H) −0,111 / +0,006 (n 479 / 464, toplam −53,0 / +2,8R, hedge'li −0,068 / −0,027) · eski hatalı (tam mum) −0,080 / +0,052. **Korumanın net katkısı: işlem başına −0,02…+0,01R → ölçülebilir fark yok (gürültü).** Bugünkü canlı düzen (3 kademe + stop erkene, 'touch'): −0,125 / +0,010, hedge'li −0,089 / −0,045. Sıkı ölçütü geçen 6 varyantın hepsi iyimser dolum mumu ('count') ile; gerçekçi sırayla hiçbiri geçmiyor. **Sonuç: düzenin kenarı yok; bıçak koruması ne kurtarıyor ne zarar veriyor.**
  - **Ajan hesabı (A4, Opus):** kapanmamış 15m mumun kalanı artık işleniyor (`pos.seen` + `restOf`; `lastTime` yalnız kapanmış mumla ilerler); yeni pozisyon/emir açıldığı canlı muma bağlanır (`anchorToLive`); bıçak mumunun kalanındaki stop emri iptal eder; süresi dolmuş emir sonraki mumda dolmaz. Kalan bilinen fark: ajan emirlerinde bıçak koruması 15m mum/ATR ile (sinyalde 4H) → "ajan vs sinyal" kıyası yanlı olabilir.
  - **Yayın döngüsü (A5):** scan.yml / pratik.yml 3 başarısız push'ta kırmızı biter; bot her turda `state.sent`'teki planları geçmişte arar (eksik kayıt kendiliğinden geri gelir). **Denetçi (A6, Sonnet):** `expectedOf` taramadaki gerçekçi satırı seçer (önce 3 kademe · sıra 1H), eğitim + doğrulama + PF + hedge'li döner; sistem metninden sabit +0,08R / %79 çıktı; yeniden puanlanan kayıtlar hata sayılmaz.
  - Testler 286 (284 geçen + 2 todo). Hepsi ana dalda; ilk canlı turlar başarılı.
  - **Açık kararlar / sıradaki:** (1) `KNIFE_GUARD` kalsın mı — ölçüm fark göstermiyor; öneri: 3 kademe denemesi (30 kapanış) bitene dek dokunma, sonra sadelik için kapatmayı tartış. (2) İncelemeden kalanlar: sweep "canlı düzen" tanımına canlıdaki short kuralı / puan eşiği (B1), gönderim mumunun kalanı (B2), motor varsayılanı `fillBarTp` (B3), coin evreni yanlılığı (B4), fonlama + hedge başlangıcı (B5), güven aralığı / n etiketi (B6), sağlık satırı (C3), önbellek kaybında hesap geri kurma (C4), günlük özet sayıları (C5), `BYBIT_MULT` scan.yml (C6), çıkarılacaklar (D1–D4), CLAUDE.md / DURUM.md küçültme (E1–E2), ajan çağrısı atlama (E3). (3) Agresif ajan sıfırlamadan beri karar kaydetmedi mi — Actions logu kontrol edilmedi.
- 13.11 **Devam 2 (kullanıcı: "KNIFE_GUARD kalsın; kalanlara önerdiğin sırayla devam et", sonra "Agresif'in 4H yasağını kodla geçersiz kıl"):**
  - **Tarama "canlıya eşit" satırları (B1):** `backtest/sweep.mjs` `liveVariants` — canlı 4H kuralları (long puan ≥ 65, MTF serbest, cooldown 6 s · short puan ≥ 75, MTF zorunlu, ADX ≥ 30 + yön, EMA200, BTC günlük rejimi, cooldown 12 s; yalnız gönderilen plan cooldown tüketir), iki çıkış (bugünkü 3 kademe / eski %80). Plan dosyasına `mtfBt` (karar anında çoklu TF uyumu) ve `cd` (cooldown yüzünden atlanan planlar) alanları; tüm satırlara `byDir` (long / short). Canlıdan fark: tam koşu 15m yüklemiyor → MTF 1H+4H ile (canlı 15m+1H+4H).
  - **Tam koşu 43435631728 düştü (36. dk, `Invalid string length`):** 1H'de atlanan planlar da saklanınca tek parça JSON ~0,5 GB'ı aştı; bekleyici yalnız başarıyı izlediği için ~70 dk fark edilmedi. Düzeltme: `writePlansFile` / `readPlansFile` (satır satır, parçalı gzip, eski dosya da okunur) + `cd` yalnız `--mtfTfs` TF'lerinde (4H). **Ders: koşu beklerken sonucu değil koşu durumunu da izle.** Yeniden tetiklendi (sonuç aşağıdaki girişte).
  - **Ölçüm dürüstlüğü paketi:** rapor satırlarında `realistic` (gerçekçi sıra + bıçak sınırı), `strict` / `strictPass` (sıkı ölçüt yalnız gerçekçi satırda sayılır), `ci90` (gün bloklu bootstrap, 1000 tekrar, sabit tohum), `inconclusive` (n < 100), `hedgedOpen` (yalnız pozisyon açıkken hedge; `hedged` ile birlikte alt–üst sınır olarak oku). Lab: 53 aile varsayılan kapalı (`DEFAULT_OFF`; `--strategies all`), dolum mumu varsayılanı `skip`. `sweep.html` / `lab.html` rozetleri.
  - **Dayanıklılık:** `bot/health.js` — özet mesajında "Sağlık 24s" satırı, `⚠️ Sağlık` uyarıları (ajan 3 ardışık karar hatası, bir turda OKX hata > %20, tur sayısı beklenenin yarısından az; tür başına 6 saatte bir) · Telegram yeniden deneme (429 `retry_after`, en çok 2) · özet: be / erken / bıçak / zaman aşımı sayıları + günlük toplam R · cache kaybında ajan ve momentum durumu yayınlanan `docs/agent/*.json`'dan geri yüklenir (**momentumu bilerek sıfırlamak için artık `docs/agent/momentum.json` da silinmeli**).
  - **Ajan:** Agresif 13.11 sıfırlamasından beri susuyordu — öğrenilmiş `params.avoidTfs: ["4H"]` sıfırlamada korunmuş, canlıda yalnız 4H açık. Kural (`candidatesFor`): yasak açık olan TÜM zaman dilimlerini kapsıyorsa uygulanmaz, karar istemine not düşülür; kısmi yasak geçerli. Ek: pozisyon/emir yokken aday kümesi değişmediyse karar çağrısı 4 saat atlanır (`idleSame`, çağrı tasarrufu). **Kontrol:** ilk uygun 4H adayında logda "avoidTfs (4H) … geçersiz sayıldı" + Agresif `lastDecision`.
  - **Diğer:** model kapısı yalnız `MODEL_MIN_PROB` > 0 ise çalışır (Variables'ta boş) · `BYBIT_MULT` scan.yml env'ine bağlandı · eğitim PNG'leri 12,1 → 1,5 MB · `_tmp_chart_test.html` silindi · CLAUDE.md 16,7 → 12,2 KB, DURUM 104 → 29 KB (eski günlük `docs/DURUM-arsiv.md`), TradingView/Bybit notları `tradingview-bybit` skill'ine taşındı.
  - Actions logundan: `AUDIT_MODEL`, `RESEARCH_MODEL`, `SHORT_RULE`, `TIME_STOP`, `MODEL_MIN_PROB` Variables boş (denetçi kod varsayılanı Opus ile koşuyor).
  - Testler 321 (319 geçen + 2 todo).
  - **Açık kararlar / sıradaki:** (1) E5: denetçi / araştırmacı modeli Sonnet'e (`AUDIT_MODEL`, `RESEARCH_MODEL`) — kullanıcı kararı. (2) Ölü bayraklar `SEND_CLAUDE` / `SEND_WAIT` + `bot/brain.js` kaldırılsın mı (`backtest/brain-sample.mjs` de kullanıyor). (3) B2: sinyal mum ortasında gönderiliyor, gönderim mumunun kalanı motorda yok. (4) B4: coin evreni bugünkü ilk 50 (hayatta kalma yanlılığı). (5) Taramadaki "en iyi 4 tek değişiklik" hâlâ iyimser satırlardan seçiliyor. (6) Ajan limit emrinde bıçak koruması 15m mumla (sinyalde 4H). (7) Eşlik todo NB / F1 (erken hedefsiz düzen, canlıda kullanılmıyor). (8) Taramada 15m MTF yok.
- 13.11 **Tam koşu 43452497120 (12 ay, ilk 50, 1H+4H; 38 dk, 16:03 UTC; bölünme 31.07.2026) — "canlıya eşit" satırlar GEÇERSİZ çıktı:**
  - Sayılar (eğ / doğr): 3 kademe + stop erkene −0,147 / −0,054R (n 116 / 182, PF 0,61 / 0,85, %90 GA −0,28…+0,00 / −0,19…+0,10; hedge'li −0,113 / −0,101; yalnız açıkken hedge +0,035 / −0,006) · eski %80 −0,155 / −0,092. Short yalnız 5 dolum (12 sinyal), long 293 dolum.
  - **Neden geçersiz:** canlıda 26.10–13.11 (19 gün) 4H'de 84 short + 52 long sinyal var; satır 12 ayda 12 short + 475 long veriyor. Canlı puan = max(küme, çoklu TF uyumu); uyum çarpanı 3 TF'de ×1,30, 2 TF'de ×1,15 (`multiTfAlignment`). Canlı 136 sinyalin 110'u 15m+1H+4H uyumlu; koşuda 15m yoktu → long ≥ 65 / short ≥ 75 eşiğini çok az plan geçti (`rejected.puan` 2.150 / 2.874 aday). Yani ölçülen şey canlının ~1/5'lik bir alt kümesi.
  - Düzeltme: `backtest/run.mjs --mtfExtra 15m` (varsayılan; 15m yalnız uyum için yüklenir, simüle edilmez), koşu yeniden tetiklendi (16:07 UTC). Kalan fark: motor planı küme puanı ≥ 50 ile üretir; canlıda küme < 50 olup uyumla eşiği geçen planlar motorda yok.
  - Genel 4H satırları (puan kuralı yok; yeni plan seti, önceki koşuyla aynı yönde): 3 kademe + stop erkene −0,091 / +0,008R (n 520 / 515; hedge'li −0,087 / −0,069; yalnız açıkken hedge +0,056 / +0,005) · %80 'touch' −0,095 / −0,032 · bıçak koruması yok −0,079 / −0,023 · koruma 'lowerBar' −0,081 / +0,009. Sıkı ölçüt: gerçekçi 0 / 109 varyant, yalnız iyimser dolum mumuyla geçen 7. Testler 322 (320 + 2 todo).
  - Not: CLAUDE.md'deki "ayda ~25 sinyal" yanlış; canlı 4H ≈ 220 sinyal / ay (≈ 115 dolum).
- 13.11 **Tam koşu 43459438073 (15m uyumlu; 12 ay, ilk 50; 17:03 UTC) — "canlıya eşit" satırlar long için kullanılabilir, short için hâlâ geçersiz:**
  - Sayılar (3 kademe + stop erkene; eğ / doğr): tümü −0,108 / −0,032R (n 166 / 241, PF 0,69 / 0,91, %90 GA −0,24…+0,04 / −0,17…+0,12; hedge'li −0,105 / −0,078; yalnız açıkken hedge +0,012 / +0,021) · **long −0,115 / −0,041R (n 152 / 236, hedge'li −0,082 / −0,077)** · short n 14 / 5 (sonuçsuz). Eski %80: −0,116 / −0,062. Sıkı ölçüt: gerçekçi 0 / 109.
  - Sinyal sayısı (canlı ↔ satır): long 52 / 19 gün (≈ 83 / ay) ↔ 643 / 12 ay (≈ 54 / ay) → aynı mertebe · **short 84 / 19 gün ↔ 36 / 12 ay** → satır canlı short'ları yakalamıyor.
  - **Kalan kök neden (B2, artık baskın fark):** canlı her 15 dk'da tarar ve 4H sinyali mum İÇİNDE gönderir — 138 canlı sinyalin yalnız 40'ı 4H mumunun ilk 20 dakikasında, 98'i (%71) sonrasında. Motor 4H planını yalnız mum kapanışında, bir kez değerlendirir. Canlıda 16 bakıştan birinde puan eşiği (short ≥ 75) aşılınca sinyal çıkar; motor bu anları görmez. Ek fark: motor planı küme puanı ≥ 50 ile üretir.
  - Canlı kayıt (26.10–13.11, yeniden puanlanmış, kapanan): long −0,104R (n 37, PF 0,66) · short −0,005R (n 36, PF 0,98) · tümü −0,056R (n 73). Long'da canlı ile 12 aylık ölçüm aynı yerde (≈ −0,1R); short ≈ 0, n küçük.
  - **Karar bekliyor:** (a) "15 dk adımlı canlı öykünmesi" (botun taramasını 12 ay geçmişte 15 dk adımla oynatmak; tahmini 2–3 saatlik koşu + Opus'luk geliştirme) ya da (b) geçmiş ölçümden vazgeçip canlı kaydı beklemek (ayda ≈ 115 dolum → ~1 ayda short n ≥ 100). Öneri (b) + long tarafı için eldeki sonuç.
- 13.11 **Kararlar (kullanıcı):** (1) 15 dk adımlı canlı öykünmesi YAZILMAYACAK; short tarafı canlı kayıtla ölçülür, ~13.12.2026'da (short n ≥ 100) değerlendirme. (2) Sıradaki iş: "ort. R nasıl artar" araştırması — önce backtest, sonra canlı ölçüm. Teşhis (koşu 43459438073, canlı 4H düzeni, n ≈ 1.036): kazanma %68–70, ort. kazanç 0,36–0,45R, ort. kayıp −1,06R → başa baş için ≈ %73–75 gerekir; maliyet ≈ 0,045R / işlem (risk ≈ %2,5) → brüt beklenti ≈ 0; sinyallerin %30'u "kaçtı" (limit dolmadan özgün TP1), %12'si süresi doldu; eşzamanlı pozisyon p90 14–26, en kötü 7 gün −21 / −30R; öğrenen puan (learn) en iyi %20'de −0,09 → −0,025R (yetmiyor). Öneri listesi kullanıcıya sunuldu (aşama 0 teşhis: giriş kalitesi / plasebo, kaçanlar, stop sonrası devam; H1 BTC'ye göre güç koşulu, H2 giriş biçimi, H3 fonlama + açık pozisyon verisi, H5 portföy sınırı, H7 maliyet; kilitli kasa dilimi + ön kayıt + canlıda gölge etiket). Onay bekleniyor.
- 13.11 **"Ort. R nasıl artar" araştırması başladı (kullanıcı onayı):** ön kayıt `docs/arastirma/on-kayit.md` (ölçümden önce commit 1361f5b7) · teşhis betiği `backtest/diag.mjs` + workflow `diag` modu (Opus) · canlı gölge etiketler `bot/shadow.js` (Opus; her sinyale `shadow`: gönderim dakikası, açık plan sayısı, stop %, BTC'ye göre güç sırası, fonlama, açık pozisyon 24s değişimi; yalnız kayıt). Testler 339 (337 + 2 todo).
  - **Aşama 0 sonucu (koşu 43482081412; ayrıntı ön kayıt dosyasının günlüğünde):** (D1) giriş zamanlamasında bilgi YOK — e-oranı eğitimde 1,00–1,04; aynı eğilimde rastgele anla fark ≈ 0 (tüm aralıklar sıfırı içeriyor); aynı anda rastgele coine göre eğitimde +0,18…+0,27 ATR ama doğrulamada tekrarlanmadı (short'ta zayıf ipucu). Plasebo A tasarımı yanlıydı (yön bilgisi geçmişe taşınıyor), karar değişmedi. (D2) giriş biçimi fark etmiyor: sinyal başına limit −0,053 / +0,005, piyasa −0,053 / −0,006 → H2 düştü. (D3) stoplar avlanmıyor (stop sonrası TP1 oranı tabandan düşük / eşit) → H6 girmedi. (D4) maliyet 0,046R, brüt −0,045 / +0,054; stop mesafesi eşiği desteklenmiyor.
  - **Sonuç:** yapı sinyalinin zamanlama değeri yok; kalan adaylar coin seçimi (H1), yeni bilgi (H3 fonlama / açık pozisyon), portföy sınırı (H4), komisyon modeli (H5). Aşama 1 için 24 aylık tam koşu + kilitli dilim gerekiyor; kullanıcı onayı bekleniyor.
  - **Gölge etiket ilk canlı tur (koşu 43483293446, 18:30 UTC):** bot hatasız; `Gölge etiket: fonlama 0/0 ok · açık pozisyon 100 coin · görüntü 1 (+1)` → açık pozisyon toplu uç noktası doğru okunuyor, ilk görüntü kaydedildi. O turda sinyal yoktu → **fonlama ayrıştırması henüz canlıda sınanmadı** (ilk sinyalde `gölge COIN: {...}` satırına / history `shadow.funding` alanına bak). Aynı logda: "ajan agresif: avoidTfs (4H) … geçersiz sayıldı", Agresif'in 2 emri var → 4H yasağı düzeltmesi canlıda çalışıyor.
- 13.11 **Aşama 1 sonucu (ön kayıtlı; koşular 43487309748 `lock=0`, 43492353902 `lock=1`; `docs/backtest/stage1.json`; betik `backtest/stage1.mjs`, Opus):** 28 aylık ayrı 4H plan seti; geliştirme = son 12 ay (bölünme 31.07.2026), kasa = önceki 12 ay (24.11.2024–18.11.2025, 43 coin). Eğitim / doğrulama / kasa:
  - Taban (bugünkü 3 kademe, gerçekçi): **−0,092 / +0,003 / −0,062R** (n 1.005 / 520 / 958; hedge'li −0,113 / −0,070 / −0,100) → kenar yok, bağımsız yılda da.
  - H1 BTC'ye göre güç (28 gün, üst / alt üçte bir): −0,040 / +0,026 / −0,031R (n 440 / 194 / 431) → tabanı +0,02…+0,05R iyileştiriyor, ölçütü geçmiyor; kasada dilimler tekdüze değil.
  - H4 portföy sınırı: N = 3 −0,068 / −0,048 / −0,095 · N = 5 −0,087 / −0,045 / −0,059 → seçim değeri yok (atlananlar daha kötü değil); düşüş iyileşmesi mekanik.
  - H5 komisyon (limit dolumlarına %0,02; motor `feeMakerPct`): en iyi durumda +0,012R.
  - **Karar: hiçbir hipotez geçmedi.** Aşama 0 + 1 birlikte: giriş zamanlaması, giriş biçimi, stop yeri, çıkış düzeni, portföy sınırı, coin seçimi → hiçbiri 4H sinyal düzenini artıya çevirmiyor. Kalan tek aday H3 (fonlama / açık pozisyon), canlı gölge etiketle ~13.12'de. Testler 348 (346 + 2 todo).
  - **Öneri (kullanıcı kararı bekliyor):** 4H düzenini optimize etmeyi bırak; kâğıtta 13.12'ye kadar sürsün (short + gölge etiket verisi için). Araştırma emeğini kesitsel momentuma (`xsmom`, hedge'li zayıf artı veren tek aile) kaydır — aynı ön kayıt disipliniyle. Gerçek parada (Deney B) bot sinyallerinin beklentisi ≈ −0,06…−0,09R: öğrenme maliyeti olarak kalsın, büyütülmesin.
- 13.11 **Momentum ön kaydı taslağı** `docs/arastirma/on-kayit-momentum.md` (kullanıcı isteği; ölçüm koşulmadı, onay bekliyor): M0 teşhis (canlı ↔ backtest uyumu — canlı momentum 21.10'dan beri −%7,7, BTC −%17; sıralamada bilgi + plasebo; fonlama gerçekçiliği; 7 varyant yan yana) → M1 (taban doğrulaması + HM1 piyasa-nötr long-short, HM2 oynaklığa göre boyut, HM3 son haftayı atla), kilitli dilim 24.11.2022–24.11.2024. Kullanıcı sorusu "sinyal puanı / ağırlıklar": ağırlıklar elle verilmiş (OB / likidite 1,1 · yapı / FVG / Elliott 1,0 · formasyon / harmonik 0,9 · fib / uyumsuzluk / Wyckoff 0,8 · mum / indikatör 0,5); puan ↔ sonuç ilişkisi zayıf (50–59: −0,116R · 60–69: −0,071 · 70–79: −0,062 · 80+: −0,292, n 117); detektör varlığı ±0,05R'den fazla ayırmıyor. Öneri: mesaja / sayfaya puan dökümü (hangi yapı kaç puan) — onay bekliyor.
- 13.11 **Puan dökümü eklendi** (Sonnet; `scoreCluster.breakdown` → plan `bd` → Telegram "Döküm: …" satırı + `signals.html` puan hücresi başlığı; yalnız gösterim). **Momentum ön kaydı onaylandı; M0 teşhis koştu (koşu 43503125194, `backtest/mom-diag.mjs`, Opus):** sıralamada bilgi VAR (en zayıf beşte birlik sonraki hafta evrenden −%1,3 / −%1,8; zayıf-5 plasebonun %0–0,2'lik diliminde) · gerçek fonlama short lehine (varsayılan ihtiyatlı) · canlı varyant backtest'te hedge'li +2,65 / +3,64 % hafta (Sharpe 2,3 / 3,2; 7 varyanttan seçim, kasa görülmedi) · **canlı kâğıt portföy backtest'le ayrışıyor: −23,3 USDT açıklanamıyor** (canlı eşit risk boyutlar, hedge her turda yeniden boyutlanır, 24–25.10'da saatlik ±20–31 USDT sıçramalar). Sıradaki: canlı kodun 15 dk adımlı yeniden oynatması (ajan yazıyor) → kaynak bulunmadan M1'e geçilmez. Testler 359 (357 + 2 todo).
- 13.11 **Momentum M0a kaynağı bulundu (koşu 43505304886, yeniden oynatma `backtest/mom-replay.js`, Opus):** bugünkü canlı kodla 21.10'dan baştan oynatma −1,19 USDT ↔ canlı −23,04; farkın tamamı ilk hafta. Neden: portföy 21.10 10:00'da, eşit risk boyutlama değişikliğinden (11:39) önce açıldı → ilk pozisyonlar 60 USDT eşit nominal; APR short'u 24–25.10'da sıkıştı (saatlik ±%30–43), 26.10'da eşit riske küçültülürken zarar `realized`'a yazıldı (trades'e düşmedi). 26.10'dan sonra canlı = oynatma (±0,6 USDT / hafta). **Kod hatası yok; geçiş artığı.** Öneri (karar bekliyor): yeniden boyutlama K/Z'sini `trades`'e yaz; canlı momentumu temiz kayıt için sıfırlamak (`docs/agent/momentum.json` + state) kullanıcı kararı. M1 kesin tanımları ön kayda yazıldı (T, HM1 long-short, HM2 ters-oynaklık boyut, HM3 son haftayı atla; kasa-M 24.11.2022–24.11.2024, iki aşamalı koşu). Testler 362 (360 + 2 todo).
- 13.11 **Momentum M1 sonucu (ön kayıtlı; koşular 43506781602 `lock=0`, 43507445359 `lock=1`; `docs/backtest/mom-stage1.json`; betik `backtest/mom-stage1.mjs`, Opus):** haftalık %, eğitim / doğrulama / kasa-M (24.11.2022–24.11.2024, 104 hafta):
  - T (canlı varyant + BTC hedge, eşit nominal): **+2,64 / +3,64 / +0,90**, Sharpe 2,27 / 3,21 / 0,98; kasada %90 aralığı [−0,16; +2,12] → **geçmedi (alt uç ≤ 0)**. Kasada short bacak −%0,45 / hafta, kazanç BTC hedge'inden (göreli fark). Pencere 14 / 56: kasada +0,32 / +0,61; eğitimde 28 gün tepe (L 56 eksi).
  - HM1 long-short, HM2 ters-oynaklık, HM3 son haftayı atla: üçü de geliştirmede geçmedi (Sharpe T'den düşük); kasada +0,95 / +1,03 / +0,49 (bilgi).
  - Bilgi satırı: canlının eşit risk boyutlaması +0,63 / +0,41 / +0,46 % hafta, Sharpe 2,05 / 2,31 / 1,25, maks. düşüş %8,6 / %3,9 / %15,5, en kötü tek işlem −%2 (kasada aralık [+0,05; +0,93]) — ön kayıtlı değildi, "geçti" sayılmaz.
  - **Karar: momentumda da kanıt eşiği geçilmedi → canlı momentum "deneme".** 4H'den farkı: işaret her dilimde artı ve sıralama bilgisi plaseboyu geçiyor; büyüklük kasada geliştirmenin üçte biri. Temiz veri kalmadı; tek sınama ileriye dönük kâğıt kayıt (canlı zaten eşit risk biçiminde koşuyor). Testler 367 (365 + 2 todo).
  - **Kullanıcı kararı bekleyenler:** (1) canlı momentum kaydını sıfırla (ilk hafta geçiş artığı) ya da 26.10 sonrasını ayrı oku; (2) yeniden boyutlama K/Z'sini `trades`'e yaz (kayıt düzeltmesi); (3) ileriye dönük değerlendirme ölçütü (öneri: 26 hafta sonra ara bakış; gerçek para yok).
- 13.11 22:40 UTC **Gölge etiket fonlama alanı canlıda doğrulandı:** 18:45'ten beri 4 sinyal (WLD, FARTCOIN, ADA, CRV; hepsi 4H short) `shadow` ile kayıtlı — fonlama −%0,008…+%0,01 (dönem 4 / 8 saat), BTC fonlaması +%0,006…0,009, `offMin` 0–225, `rsRank` 0,22–0,57 (99 coin), `openSame` 7–11 ≤ `openAll`; `oiChg24h` beklenen şekilde boş (ilk 24 saat). Puan dökümü (`bd`) 22:30 CRV kaydından itibaren yazılıyor. Sıradaki bakış: 14.11 akşamı `oiChg24h` doldu mu.
- 14.11 **Kullanıcı kararları uygulandı (momentum):** (1) canlı kayıt sıfırlama — `MOMENTUM_RESET` (kod varsayılanı `2026-11-14`; `applyReset`, Opus): eski yayın `docs/agent/archive/momentum-ilk/momentum.json`, yeni portföy 300 USDT boş, ilk dengeleme 16.11.2026 00:00 UTC; (2) yeniden boyutlamada gerçekleşen K/Z `trades`'e kısmi satır (`reason: 'resize'`, `stats.resizes` / `resizePnl`; muhasebe aynı); (3) ileriye dönük izleme tanımı ön kayıtta, **ara bakış 17.05.2027** (ortalama > 0 ve maks. düşüş ≤ %16 → tutarlı; düşüş > %20 ya da tek işlemde > %5 kayıp → hemen değerlendirme). Testler 371 (369 + 2 todo). Kontrol: ilk canlı turun logunda "Momentum: kayıt sıfırlandı" + arşiv dosyası; 16.11 sonrası ilk dengeleme mesajı.
- 14.11 02:30 UTC **Momentum sıfırlaması canlıda gerçekleşti (koşu 43546684255):** `docs/agent/momentum.json` → `resetTag` 2026-11-14, özsermaye 300, pozisyon 0, işlem 0, `lastRebalance` 09.11 00:00, `nextRebalance` 16.11 00:00; arşiv `docs/agent/archive/momentum-ilk/momentum.json` (özsermaye 276,92, −%7,69; 5 short + BTC hedge açık, 8 işlem). İleriye dönük izleme 16.11 dengelemesiyle başlar.
- 14.11 **Bilgi taraması (kullanıcı fikirleri + ek adaylar; ön kayıt `docs/arastirma/on-kayit-tarama.md`, koşu 43550769850, `backtest/screen.mjs`, Opus):** olay / grup sonrası göreli getiri ↔ rastgele coin plasebosu, iki yarı (2022–2024 / 2024–2026). **Hiçbir aday geçmedi.** K1 pump (+%25, hacim 3×; 328 olay): sonraki 3 gün +%4,0 / +%3,6 göreli — geri verme yok, ortalamada devam; aralık sıfırı içeriyor; short için sıkışma medyan %16, p90 %70, en büyük %741 → **pump'a short açma fikri veriyle çelişiyor**. K2 düşüş: veri yok / etki yok. K3 günlük yapı sinyalleri (2.093 sinyal): plaseboya fark ≈ 0 → günlükte de yön bilgisi yok. K4 yeni listelenen, K6 yüksek oynaklık: işaret ters, anlamsız. K5 fonlama (13 hafta, bilgi): iki uç da sonraki hafta −%2 → canlı etiketle izlenecek. Testler 382 (380 + 2 todo).
  - **Durum özeti (13–14.11 üç araştırma):** 4H düzeni kapandı · momentum "kanıtlanmamış ama umut verici", ileriye dönük izlemede (ara bakış 17.05.2027) · tarama aday çıkarmadı. Açık ölçümler: 13.12 short tarafı + gölge etiketler (fonlama / açık pozisyon) + "puan v2". Öneri (kullanıcı kararı): fiyat tabanlı yeni kenar aramayı durdur (her yeni tarama yanlış pozitif riskini artırır); emeği Deney B kayıtlarına (kullanıcının kendi işlemleri) ve ileriye dönük kayıtlara ver.
- 14.11 **Fonlama geliri (taşıma) araştırması (kullanıcı isteği; ön kayıt `docs/arastirma/on-kayit-fonlama.md`, betik `backtest/carry.mjs` Opus, kaynak özeti `docs/arastirma/kaynaklar-fonlama-seviye.md` Sonnet):** Hyperliquid saatlik fonlama 2023-06 → 2026-11, 40 coin. BTC yıllık fonlama 2024 %24 → 2026 %5,6. BTC + ETH sürekli taşıma (maliyet %0,39, sermaye üzerinden): ham %15,6 / %5,6; OKX'e ölçeklenince (Hyperliquid ≈ 1,45–1,76 kat) **%9,8 / %3,6 → eşik (%5, iki yarıda) geçilmedi: "getirisi zahmetine değmiyor"**. Dönen ilk-5 ve eşik anahtarı daha kötü (devir maliyeti). Yüksek fonlama kalıcı (haftaların %97'si) ama maliyeti karşılamıyor. Kaynaklar: BIS "Crypto carry" ortalama > %10, Ekim 2025'te nötr pozisyonlar zarar gördü; Bybit spot komisyonu %0,1. Kullanıcı CSV'leri ~1 hafta sonra. "Kendini gerçekleştiren kehanet" tartışması: yuvarlak sayılarda emir kümelenmesi belgelenmiş (Osler 2003), fib için bulunamamış; önerilen "sahte seviye testi" kullanıcı kararında. Testler 394 (392 + 2 todo).
- 14.11 **Sahte seviye testi (kullanıcının "kendini gerçekleştiren kehanet" düşüncesi; ön kayıt `docs/arastirma/on-kayit-seviye.md`, koşu 43561254457, `backtest/levels.mjs` Opus):** inanılan seviyelerde tepki oranı − komşu sahte seviyelerde tepki oranı, 4H, 50 coin, 2022-11 → 2026-11. **Fibonacci (0,382 / 0,5 / 0,618 ↔ 0,31 / 0,44 / 0,56 / 0,66): sonuçsuz (olay 48 / 144 < 200), işaret ters** (−0,03 / −0,12; ikinci yarıda aralık sıfırın altında). **Yuvarlak sayılar: geçmedi, işaret ters** (%40,7 ↔ %44,7 ve %40,0 ↔ %41,2; aşağıdan yaklaşmada yuvarlak seviye daha sık kırılıyor). Yani 4H ölçeğinde "çok inanılan seviye daha çok tepki çeker" görülmedi. Aynı gün kullanıcıyla "güç yüzüğü" (rejime göre model seçen üst beyin) tartışıldı → **rejim haritası + trend yönünde işlem testi** ön kaydı `docs/arastirma/on-kayit-rejim.md` (SMA50 / 200 dizilimi; BTC + ETH; bağımsız dönem = 24.11.2022 öncesi, hiç bakılmadı), betik yazılıyor. Testler 407 (405 + 2 todo).
- 14.11 **Rejim haritası + trend testi (kullanıcı önerisi: SMA dizilimi; ön kayıt `docs/arastirma/on-kayit-rejim.md`, koşu 43562586738, `backtest/regime-map.mjs` Opus):** BTC + ETH "yukarıda long / aşağıda short" (SMA50 / 200): bağımsız dönem (07.2020–11.2022) haftalık +%1,71, Sharpe 1,47 ama tamamı long bacaktan (≈ al-tut getirisi, düşüş %54 ↔ %114); **short bacak iki dönemde de ≈ 0 (+0,05 / −0,02)**; bilinen dönem +0,27 (al-tut +0,79); komşu ortalamalar tutarsız → **geçmedi**. Harita (betimsel): 4H sinyallerde BTC trendiyle AYNI yöndeki işlemler en kötü (−0,102R, n 1.192; ters −0,011, karışık −0,025) · fonlama geliri fonlama durumuna mekanik bağlı (yüksek %0,59 / hafta ↔ düşük %0,07) · momentum her durumda artı, AŞAĞI'da zayıf. İleriye dönük izlenecek: F1 (trendle aynı yön sinyaller kötü), F2 (taşıma yalnız fonlama yüksekken), F3. Kullanıcıyla "güç yüzüğü" tartışması: rejime göre model seçimi için kanıt yok; işe yarayan tek "izin kuralı" gözlenen fonlama durumu. Testler 417 (415 + 2 todo).
- 14.11 **Durum satırı eklendi** (kullanıcı onayı; `bot/status.js`, Sonnet + orkestratör düzeltmesi: dinamik içe aktarma): günlük özet mesajında `Durum: BTC trend … (50/200 günlük) · kısa vade … (4H: 12s/1g/1h) · oynaklık … · fonlama …`; yalnız gösterim. İlk canlı özet mesajında dört alanın dolu geldiği kontrol edilecek. **HT3 kısa vadeli dizilim testi (kullanıcı sorusu: "4H işlem için daha kısa ortalamalar"; ön kayıt eki, koşu 43564086338, Opus):** 4H'de kapanış > SMA3 > SMA6 > SMA42 (12s / 1g / 1h) → long, tersi short; BTC + ETH, 4H verisi 12.2019'dan. **Geçmedi:** net haftalık −%0,57 / −%0,62 (brüt +0,41 / +0,35; maliyet %0,90 / hafta, yılda ~630 değişim); short bacak −0,77 / −0,57 (aralık sıfırın altında); aşağı dizilimden sonraki 1 günde short −%0,41 / −%0,12 (tepki); durum dönemlerinin medyanı 8 saat. 4H sinyallerde coin'in kısa diziliminle aynı yön −0,073R ↔ ters −0,031R. Testler 432 (430 + 2 todo).

## 15.11.2026 günlüğü
- 15.11 **Yerel oturum: devirde kalan X gönderisi okundu** (`x.com/foodloss_otoko/status/2121632355555397802`, 14.11, ~108 bin görüntülenme). İçerik: `tradingview-indicator-for-ai-agents` adlı bir Pine göstergesinin tanıtımı — kapanan mumu JSON'a çevirir (OHLC, gövde / fitil, mum formasyonu, trend, momentum, hacim, yapı, önceki gün tepe / dip), 0–100 kurulum puanı verir, webhook ile Claude'a yollar; Claude son 5 mum + üst zaman dilimine bakıp long / short / uzak dur + giriş / stop / hedef / boyut söyler. **Hiç ölçüm yok** (backtest, örneklem, maliyet verilmemiş; yalnız "önce kâğıtta dene"). Değerlendirme: yeni bilgi kaynağı değil, aynı fiyat-yapı girdileri; bu repoda zaten var (bot puanı `bd` + `AGENT_SOURCE=signals` ajanları) ve 13–14.11 ölçümleri bu girdilerde kenar bulmadı (giriş zamanlaması e-oranı ≈ 1,0). Piyasa yapısıyla ilgisi yok → `notlar-piyasa-yapisi.md`'ye **işlenmedi**; depo indirilmedi. Kod değişikliği yok; testler aynı (432 = 430 + 2 todo).

## 15.11.2026 (yerel oturum) — fib kesişiminde iç dalga sayımı: etiket + ön kayıtlı ölçüm (koşu sürüyor)
- Kullanıcı sorusu: fib kesişiminde (itki → ABC, 0,618 × 1,272) itkinin 5 dalga, ABC'nin iç yapısının uygun olması düzeni güçlendirir mi; sistem
  bakıyor mu? Cevap: bakmıyordu (dedektör yalnız 4 ZigZag pivotu: P0, P1, A, B). Kullanıcı kararı: etiket eklensin + 5m / 15m'de ölçülsün.
- **Ön kayıt:** `docs/arastirma/on-kayit-fib-dalga.md` (commit 184bd8f9, ölçümden önce). Soru "kârlı mı" değil, **etiketin ayırma gücü**: ort.
  R("5'li ✓" itki) − ort. R(diğerleri); 5m son 6 ay, 15m son 24 ay, ilk 50, taban `fib_cluster_g`, %0,05 + %0,05, kötümser dolum. Geçer = iki
  dilimde fark > 0 ve %95 bloklu bootstrap alt ucu > 0, grupta dilim başına n ≥ 100. Kural adayı için ayrıca grup tek başına sıkı ölçüt +
  hedge'li R > 0. İç sayım eşiği = bulan ZigZag eşiğinin yarısı (tek sabit seçim). A bacağı sınıfı yalnız bilgi satırı.
- **Eklendi (commit 216a2105):** `src/ew/innerCount.js` (ortak sayım: tek parça / 3'lü / 5'li ✓ / 5'li ✗ / 7+), tarayıcıda fib kesişimi
  kartı / detay paneli / coin sayfasında "İtki: … · A: …" etiketi (yalnız bilgi; puan, plan, sinyal üretimi aynı; bot not metni değişmedi),
  `backtest/lab/fibwave.mjs` + `backtest.yml` `fibwave` modu → `docs/backtest/fib-wave.json`. Testler 440 (437 geçti + 2 todo + 1 kalan).
- **Kalan 1 test eski ve yalnız yerelde:** `tests/levels.test.js` uçtan uca; `levels.mjs` / `lab/run.mjs` ana çalıştırma kontrolü
  (`import.meta.url === new URL('file://' + argv[1]).href`) yerel yoldaki `~` ve boşluk yüzünden tutmuyor (betik sessizce hiçbir şey yapmıyor);
  Actions'ta sorun yok. Düzeltilmedi (kapsam dışı); `fibwave.mjs` yol karşılaştırmasıyla yazıldı.
- **Bekleyen:** koşu 43757737205 (`mode=fibwave`, 15.11 20:22 UTC; ~60 bin mum isteği, tahmin 2–5 saat, adım sınırı 270 dk). Aşılırsa yerelde
  `node backtest/lab/fibwave.mjs --tfs 5m` ve `--tfs 15m` (dosya birleşir). Bitince `fib-wave.json` `verdict` alanları okunur, sonuç buraya ve
  `CLAUDE.md` bulgu özetine yazılır. Tarayıcıda etiketin görünümü ekranda henüz gözle doğrulanmadı.
- **16.11 SONUÇ (koşu 43757737205 bitti, 2 sa 57 dk; `docs/backtest/fib-wave.json`): iç dalga etiketi ayırmıyor → GEÇMEDİ, fikir kapandı.**
  Birincil fark = ort. R("5'li ✓" itki) − ort. R(diğerleri), [%95 aralık]:
  - **5m** (6 ay; 21.824 sinyal, 4.279 dolan): eğ **−0,119** [−0,319; +0,093] (n 230 ↔ 2.690) · doğr **−0,186** [−0,430; +0,100] (n 103 ↔ 1.256).
    "5'li ✓" grubu tek başına −0,378 / −0,383R (PF 0,57 / 0,56), diğerleri −0,259 / −0,197R.
  - **15m** (24 ay; 23.048 sinyal, 4.324 dolan): eğ **−0,185** [−0,391; +0,051] (n 198 ↔ 2.319) · doğr **+0,010** [−0,254; +0,279] (n 145 ↔ 1.662).
    "5'li ✓" grubu −0,261 / −0,086R (PF 0,67 / 0,89), diğerleri −0,076 / −0,096R.
  - İşaret dört hücrenin üçünde TERS (5'li itki daha kötü), hiçbirinde aralık sıfırı dışlamıyor. Düşük maliyette aynı (5m −0,146 / −0,199 ·
    15m −0,194 / +0,017). Hedge'li farklar ≈ 0 (5m +0,02 / +0,06 · 15m −0,06 / +0,19; aralıklar sıfırı içeriyor).
  - Bilgi (karar vermez), sınıf başına eğ / doğr R — 5m: tek parça −0,35 / −0,14 · 3'lü −0,22 / −0,30 · 5'li ✗ −0,17 / −0,25 · 7+ −0,27 / −0,15;
    15m: tek parça −0,02 / −0,09 · 3'lü −0,08 / −0,04 · 5'li ✗ −0,25 / −0,09 · 7+ −0,05 / −0,14. Hiçbir sınıf iki dilimde artı değil; sıralama
    dilimler arasında tutarsız. A bacağı: "A 5'li ✓" çok nadir (n 10–20, sonuçsuz); "A 3'lü" 5m −0,27 / −0,29 · 15m −0,15 / −0,02. Birleşik
    (itki 5'li ✓ + A uygun) n 24–69 → sonuçsuz (15m +0,06 / +0,00; 5m −0,01 / −0,93).
  - Dolum oranı her sınıfta ≈ %18–21 (kurulumların ~%80'i dolmadan kaçıyor; etiket bunu da değiştirmiyor).
  - **Karar:** etiket tarayıcıda "yalnız bilgi" olarak kalır (kullanıcı istedi), filtre / kural olmaz. Not metnindeki "ölçülmedi" ibaresi
    "ölçüldü, ayırmıyor" yapıldı. Başka iç eşik denenmez (ön kayıt). Düşük TF fib kesişimi ailesi kapalı kalır.

## 16.11.2026 (yerel oturum) — sabah piyasa özeti (BTC + ETH, altın) eklendi; bayrak kullanıcıda
- Kullanıcı isteği (X'te gördüğü günlük altın analizi gönderisinden esinle): BTC (ETH ile) ve altın için her sabah kısa, anlaşılır bir özet +
  Pazartesi haftalık sürüm; yön, destek / direnç, "tek yönlü gidiyorsa oradan en son ne zaman geçmiş, sonra ne yapmış". Kararlar (kullanıcı):
  06:00 Almanya saati · yalnız kod (model yok; sonra değerlendirilecek) · altın yalnız ons dolar · grafik olsun.
- **Eklendi (commit 2aeeb759):** `bot/brief/` (core, format, schedule, chart, run.mjs), ayrı workflow `.github/workflows/brief.yml` (cron 04:00 +
  05:00 UTC, betik Berlin saatine göre seçer; `force` / `weekly` girdileri), durum `docs/brief/state.json`. Bayrak **`MARKET_BRIEF`**, varsayılan
  kapalı. Mesaj tahmin değil harita: fiyat + değişim, yön (regime.js horizonTrend: EMA50 + eğim + ADX; kaç gündür), beklenen oynama (ATR),
  en yakın 2 direnç + 2 destek NEDENİYLE (önceki gün / hafta tepe-dip, tarihli dönüş noktası, yuvarlak sayı; gösterge türevi seviye yok),
  "bu bölge" (≥ 20 gündür görülmeyen fiyat → en son tarih + sonraki 7 gün, "tek örnek") ya da salınım satırı (≥ 10 gün 3 ATR içinde), "İzle"
  (kapanışla kırılırsa hangi seviye açılır), "Dün" takibi, ETH tek satır (ayrışırsa ayrı blok). Testler 453 (450 geçti + 2 todo + bilinen 1).
- **Altın kaynağı:** OKX `XAU-USDT-SWAP` (anahtarsız; geçmiş 09.04.2025'ten). Alt ajan ölçümü: OKX XAU endeksine göre günlük kapanış sapması
  medyan +%0,02 (p05 −%0,40); 16.11 sabahı X'teki gönderinin spot fiyatıyla (3.867) bizim 3.866 uyumlu. Hafta sonu sürekli vadeli işlem
  görüyor → altın yalnız hafta içi mumlarla, Cmt / Paz ve 25.12 / 01.01'de mesaj yok. Haftalık altın yönü için veri sınırda (84 hafta, kural 80 ister).
- **Deneme gönderimi yapıldı:** koşu 43816310325 (16.11 06:22 UTC, `force` + `weekly`): btc-daily, xau-daily, btc-weekly, xau-weekly "gönderildi".
- **Bekleyen:** kullanıcı deneme mesajlarını değerlendirecek (uzunluk, "beklenen oynama" satırındaki parantez, haftalık özet satırı), beğenirse
  Variables'a `MARKET_BRIEF=1` ekleyecek. Sonra: "İzle" kısmını Claude'un yazması (birkaç cent / ay) ve haber / takvim satırı isteğe bağlı.
  İlk zamanlanmış gönderimde kontrol: çift gönderim yok mu, "↩️ Dün" satırı geldi mi (gerçek veride henüz görülmedi; ayrışan ETH bloğu da).

## 16.11.2026 (yerel oturum, devam) — iki soru: coin yığılması, bulut kaydı
- **"Hep aynı coinler":** sabit coin listesi yok; evren OKX hacimde ilk 100 (`TOP_N` varsayılan), Variables'ta ezme yok. Canlı 4H, 26.10'dan beri
  148 sinyal / 53 coin (rastgele dağılımda ≈ 77 beklenir); ilk 10 coin %41, ilk 20 %66; MAGIC 11 (8'i dört günde, hepsi long). Neden: 6 s bekleme
  sonrası aynı kurulumun yeniden gelmesi (aynı coinde aralık medyan 21 s) + trend koşulları + tur başına 3 mesaj. Sonuç: canlı sinyaller bağımsız
  değil, n olduğundan büyük görünür. Öneri: dokunma (`COOLDOWN_H=24` seçenek, ölçülmedi); kullanıcı karar vermedi.
- **Bulut kaydı (takip listesi eşitlenmiyordu):** neden token'ın Contents izni salt okunur; kullanıcı "Read and write" yaptı, düzeldi. **Açık:**
  `testCloud` hesabın yetkisine bakıyor (`permissions.push`), token'ınkine değil → salt okunur token "Bağlandı" diyor. Düzeltme (gerçek yazma
  denemesi) önerildi, kullanıcı yanıtlamadı.
- `MARKET_BRIEF=1` kullanıcı tarafından açıldı; ilk zamanlı gönderim 17.11 06:00 Berlin (çift mesaj / "↩️ Dün" / state commit kontrol edilecek).

## 17.11.2026 (yerel oturum) — sabah özeti zamanında gelmedi: GitHub zamanlayıcısı
- **Bulgu:** `brief.yml`'in 04:00 / 05:00 UTC cron'ları 17.11'de hiç çalışmadı (bayrak 16.11'de açıktı). GitHub'ın zamanlayıcısı bu depoda
  tetiklemelerin çoğunu düşürüyor: `scan.yml` `*/15` cron'u günde yalnız 2–4 kez geliyor; tarama asıl olarak dış zamanlayıcının
  (cron-job.org) `workflow_dispatch` çağrısıyla 15 dakikada bir çalışıyor.
- **Düzeltme:** `scan.yml` sonuna adım — `MARKET_BRIEF=1` ve `planRun` "gönder" diyorsa (Berlin 06:00–11:59, o gün gönderilmemiş)
  `brief.yml`'i tetikler. Özet artık 06:00–06:15 Berlin arasında gelir; hata olursa pencere içinde 15 dakikada bir yeniden denenir.
- 17.11 özeti elle tetiklendi (koşu 44050306055, 09:51 Berlin: btc-daily + xau-daily gönderildi, `daily.lastDate` yazıldı).
- **Bekleyen:** 18.11 sabahı ilk kendiliğinden gönderim (saat, tek mesaj, "↩️ Dün" satırı).
- **Sinyal kanalı (17.11, kullanıcı isteği: sinyalleri arkadaşlarla paylaşmak):** Secret `TELEGRAM_SIGNAL_CHAT_ID` doluysa kurulum / takip /
  sonuç grafiği yalnız o kanala gider, gerisi ana sohbette kalır; paylaşılan kanalda kişisel pozisyon satırı yazılmaz. Boşsa değişiklik yok.
  Kanalı kurmak ve secret'ı eklemek kullanıcıda. Kullanıcıya not düşüldü: 4H düzeninin ölçülmüş kenarı yok, kanal açıklamasına yazılmalı.
- **Tarayıcı (17.11):** sonuç kartına ve sağdaki ayrıntı şeridine plan satırı eklendi — Giriş · Stop · TP1 (…R) · TP2 (…R); takibe alınca
  dondurulan planla aynı hesap (`planOf` = gevşek `buildPlan`). Tarayıcıda gözle doğrulanmadı. Sinyal kanalı kuruldu ("Bull on paper",
  kullanıcı secret'ı ekledi; bağlantı testi koşu 44055168039 "gönderildi"); `scan.yml` `signal_test` girdisi eklendi.
- **Yüksek ADX'te short (17.11, arkadaşın "ADX 57 trend ↓ en iyi" gözlemi):** tek satır n 16 = sıralama şansı (64 ADX satırı). Aralıklara
  toplanınca görülmüş dönemde ADX ≥ 40 short +0,108R (n 960, 1H + 4H) ↔ long −0,059R. Ön kayıt → bağımsız 24 ayda 4H ölçümü (koşu 44085171578,
  36 dk): **sonuçsuz**, n 53 / 42. Eğ +0,058R PF 1,29 hedge'li +0,089 · doğr +0,343R PF 3,31 hedge'li +0,178; 95 işlem 51 gün / 24 hafta.
  Bilgi: tüm short'lar −0,041 / −0,040R · ADX 25–39 short +0,027 / −0,146 · ADX ≥ 40 long −0,017 / +0,238 (n 21 / 21). Görülmüş dönemde 4H
  birincil +0,265 / +1,209R ama hedge'li −0,116 / +0,050 (n 56 / 11). Kural yok; 1H bilgi koşusu (`adxshort1h`, ≈ 3 saat) kullanıcı isterse.
- **AAVE "stop oldu ama aktif görünüyor" sorusu:** stop 12:15–12:30 UTC mumunda değdi, bot 12:27 turunda kapattı; gecikme yok (tur aralığı).
- **Hata düzeltildi (17.11): evrenden düşen coinde bekleyen plan izlenmiyordu.** KAITO 4H short (giriş 0,1827) 14:04 UTC'de OKX'te doldu ama
  kayıtta "bekliyor" kaldı: KAITO o gün hacimde ilk 100'ün dışına çıktı → tarama satırı yok; `ownCandles` yalnız dolmuş planları ve 2 günden
  eski / TF'si kapalı planları ayrıca indiriyordu → bekleyen plan 24 saat sonra yanlışlıkla "expired" olacaktı. Düzeltme: `needsOwnCandles`
  (`bot/plan.js`; satır hiç yoksa bekleyen dahil ayrı izlenir) + aynı TF'de ayrı izlenen planda dolum mumu sırası için 15m alt TF
  (yoksa aynı 4H mumunda sahte "erken hedef"). **Geçmiş etki:** 26.10'dan beri "expired" yazılan planların bir kısmı gerçekte dolmuş
  olabilir (yalnız coin'i o 24 saatte ilk 100'den düşenler) → canlı kayıt bu yönde eksik; sayımı yapılacak.
- **Eksik kayıtlar düzeltildi (17.11):** 26.10'dan beri "expired" 15 4H planın hepsi gerçek 4H + 15m mumlarla yeniden oynatıldı (`replayItem`);
  takip kodu ve motorun anlaştığı 4'ü `rescored.json`'a eklendi: MEGA long 28.10 stop −1R · OL long 02.11 stop −1R · KAITO short 06.11 kaçtı
  (işlem yok) · KAITO short 09.11 başa baş +0,174R (motor +0,265). PENGU 09.11'de takip "expired" ↔ motor "missed" → değiştirilmedi. Canlı
  4H düzeltilmiş kayıt: n 86 → 89, ort. +0,002 → **−0,019R** (toplam +0,16 → −1,66R). Düzeltilmiş kayıt sayısı 8.

## 17.11.2026 (yerel oturum, akşam) — arkadaşın botu incelendi; `olcum` skill'i
- **Arkadaşın botu (klonnist/Hasanwavebot, kullanıcının isteği):** 4H sekmesi 18 işlem +%20,3. Sayılar gerçek (18 girişin hepsi OKX saatlik
  mumunun içinde; bakiye işlemlerden yeniden hesaplanınca tutuyor). Kanıt değil: long 8 işlem 1 kazanç −517 $, short 10 / 10 +2.539 $, hepsi
  16.10–15.11 düşüşünde, 5'i SOL; işlem başına risk hesabın %0,6–5,3'ü (toplam +8,35R); komisyon yok (≈ 45 $); aynı kod 15m'de −0,07R (n 74),
  1D'de −%7,7 (n 5); kayıt 22.09'da sıfırlanmış. VWAP sekmesi (+%99, 1.398 işlem) ayrıntılı incelenmedi; komisyon tek başına ≈ 7.000 $.
- **`olcum` skill'i (kullanıcı onayı):** ölçüm disiplini tek yerde — `.claude/skills/olcum/` (SKILL.md + bulgular / ön kayıt şablonu /
  tuzaklar). `CLAUDE.md`'deki uzun bulgu özeti `references/bulgular.md`'ye aynen taşındı; `CLAUDE.md`'de kısa sonuç + kapananlar listesi
  kaldı (20,2 → 13,7 KB). Kural değişmedi. Bundan sonra yeni ölçüm sonucu `bulgular.md`'ye madde olarak yazılır.
- Testler: 469 (466 geçti, 1 bilinen `levels` yerel yol hatası, 2 todo). Kod değişmedi.

- **Deney B ara bakış (17.11, kullanıcının isteğiyle Bybit'ten okundu; dosyalar yalnız yerelde `tools/trades/*-2026-11-17.csv`):** 10–17.11
  arası 30 pozisyon (21 artı, 9 eksi). İlk stopu bulunabilen 16'sında ort. +0,63R; en büyük tek işlem (BNB) çıkınca ≈ −0,13R (n 15). Long 3 / 3
  kayıp, short 13 ort. +1,02R → dönem düşüş, yön etkisi. Kural sapmaları: stop < %1 üç işlem (üçü de kayıp), risk > 2,5 $ üç işlem, 1 tasfiye
  (ICP, stop %11,5; tasfiye stoptan önce). 14 pozisyonda ilk stop emir geçmişinde bulunamadı (R hesaplanamadı). Tam değerlendirme ~21.11 /
  yön dengelenince.
- **Bybit DEMO köprüsü (17.11, kullanıcı kararı: gerçek değil demo hesap):** `bot/exchange/bybit.js` (yalnız `api-demo.bybit.com`, host
  kilitli) + `bot/exchange/demo.js` (limit giriş + ekli stop → dolunca reduce-only kademe emirleri → kademe dolunca stop taşıma; kâğıt ↔
  borsa sapma kaydı `docs/signals/demo.json`). **Actions'tan Bybit'e erişim yok (HTTP 403, ABD IP; koşu 44157389458)** → `BYBIT_DEMO`
  Variables'ta açılmayacak; yerel başlatıcı `bot/exchange/local.mjs` + `tools/demo-runner/run.sh` (kullanıcının Mac'i; Mac'ten erişim 200).
  Kullanıcı demo hesabı açtı (100 $), API anahtarı izinleri işaretlendi (Read-Write, Unified Trading); anahtarın yerel dosyaya girilmesi
  ve launchd görevinin kurulması bekliyor. Avrupa sunucusu (B) ve OKX demo (C) seçenekleri ertelendi. Testler 492 (489 geçti, 1 bilinen, 2 todo).

- **Bybit demo yerelde ÇALIŞIYOR (17.11 akşam):** anahtar `~/.config/kripto-demo/env` (risk 1 $), klon `~/kripto-demo` (iCloud dışı), launchd
  görevleri `com.kripto.demo-runner` (15 dk) + `com.kripto.demo-awake` (`caffeinate -s`, prizdeyken uyanık); günlük `~/Library/Logs/kripto-demo.log`.
  İlk iki turda 6 bekleyen plan için demo hesaba limit giriş + ekli stop gönderildi (borsada doğrulandı); 1 plan "aynı sembolde açık iş" diye
  atlandı. Kaldırma: `launchctl bootout gui/$(id -u)/com.kripto.demo-runner` (ve `-awake`). Açık: ilk dolumda kademe emirleri ve stop taşıma
  canlıda doğrulanacak; `sonuc_farki` / `borsa_doldu_kagit_*` sapmaları 13.12 değerlendirmesinde okunacak.
- **Demo boyutlama (17.11, kullanıcı kararı):** yeni demo emirleri o anki demo özsermayesinin %1'i ile girer (`BYBIT_DEMO_RISK_PCT=1`, yerel
  anahtar dosyası; özsermaye ≈ 165.400 $ → ≈ 1.654 $ / işlem). Amaç: ileride büyük boyutla girmeyi simüle etmek. İlk 6 bekleyen emir 1 $ riskle kaldı.
- **Demo tabanı (17.11, kullanıcı kararı):** yüzde risk yalnız USDT özsermayesi üzerinden (`BYBIT_DEMO_RISK_BASE=USDT`). Demo USDT 50.000 idi;
  demo fon talebiyle 100.000'e tamamlandı → risk 1.000 $ / işlem. Bekleyen 6 giriş emri iptal + yeniden gönderme yerine `order/amend` ile
  yeni adede çekildi (aynı orderLinkId yeniden kullanılamadığı için); borsada doğrulandı (toplam ≈ 184.000 $ nominal, altısı da short).

## 17.11.2026 (yerel oturum, gece) — aynı girişli tekrar sinyal engeli (`DEDUP_WAITING`, varsayılan kapalı)
- **Kullanıcının gözlemi:** XRP 4H short iki kez bekliyor (17.11 02:45 ve 16:00 UTC, ikisi de giriş 0,9812). Demo köprüsü ikincisini
  zaten atlıyor (sembol başına tek iş); kâğıt kayıt ve Telegram ikisini de ayrı sinyal sayıyor.
- **Sayım (kaba):** 26.10'dan beri 171 canlı 4H planın 21'i, önceki plan dolmadan aynı girişle (fark < %0,05) yeniden gelmiş.
- **Eklendi:** `sameWaiting` (`bot/plan.js`) + `DEDUP_WAITING=1` / `DEDUP_PCT` (varsayılan 0,1): aynı coin + yön + TF'de `waiting` plan varken
  girişi tolerans içindeki yeni plan gönderilmez ("aynı girişli plan bekliyor" elenme nedeni). Farklı seviye ve dolmuş plan engellemez.
  Bayrağı kullanıcı açar. Ajan aday listesi (`liveEligible`) değişmedi.
- **13.12 değerlendirmesi:** bayrak öncesi tekrarlar tek sayılır; öncesi / sonrası aynı havuzda toplanmaz.
- **Kullanıcının gerçek XRP işlemi:** 0,9694'ten short (planın girişi 0,9812; girilen fiyat planın erken hedefi). Deney B tablosunda "plan dışı giriş" notuyla.

## 18.11.2026 (yerel oturum) — demo ilk gece, emir fişi aracı
- **Demo ilk gece (özsermaye 101.709,92 USDT, +%1,71; gerçekleşen +1.112,15):** 7 giriş doldu; TIA, SOL, XRP, LINK ilk kademe (T1) sonrası
  girişe çekilen stoptan kapandı (+0,14…+0,20R), DASH ve BCH'de T1 doldu ve **stop girişe taşındı (dolum sonrası akış canlıda doğrulandı)**,
  BNB açık. Sapmalar: `borsa_doldu_kagit_bekliyor` (TIA, SOL, XRP); XRP'de demo kapandı, kâğıt hâlâ `active` (13.12'de `sonuc_farki` sayımı).
  Tek gece, aynı düşüşte 7 short: kanıt değil.
- **Doğrulandı:** pozisyon yokken Reduce-Only emir Bybit'te reddediliyor (110017) → kademeler ancak dolumdan sonra girilebilir.
- **Kullanıcı isteği:** gerçek hesapta emir girme skill'i → reddedildi (gerçek emir yok). Yerine **emir fişi**: `tools/trades/ticket.mjs`
  + `emir-fisi` skill'i (plan → Bybit'e elle girilecek sayılar, Deney B riski long 1 $ / short 0,5 $, uyarılar). Test `tests/ticket.test.js` (5).
- `tradingview-bybit` skill'ine emir ekranı ve demo modu notları eklendi (kullanıcının ekran görüntülerinden).
- **Açık:** aynı yön toplam risk sınırı (demoda 4 short aynı anda açıktı, %4); demo özsermayesi günlük özete satır; demo marjin modu Cross (gerçek kural izole).

## 18.11.2026 (yerel oturum, devam) — arkadaşın kayma sorusu; hacim eşiği ölçümü: GEÇMEDİ
- **Emir defteri (anlık, Bybit vadeli):** 30.000 $ piyasa alışında kayma BTC / ETH ≈ 0 · XRP %0,012 · BCH / TAO / TIA / DASH %0,05–0,09 ·
  KAITO %0,34 · MAGIC %0,88. Demo pozisyonları 25–37 bin $; demo kendi fiyat etkisini göstermez. Kullanıcı demoya hacim eşiği koymadı.
- **Ön kayıtlı ölçüm (`on-kayit-hacim-esigi.md`, `liq.json`, `backtest/liq.mjs`):** canlı 4H düzeni, Bybit 7 g ort. ciro ≥ 20 M$, son 12 ay →
  eğ −0,110R / doğr −0,018R, PF 0,69 / 0,94, hedge'li eksi, n 766 / 347 → **geçmedi**. 100.000 $ %1 bileşik: 35.038 $ (düşüş %74,6);
  filtresiz 23.518 $. Aynı anda 25 açık pozisyona kadar çıkıyor (%25 açık risk).
- Testler 510 (507 geçer, 2 todo, 1 bilinen `levels`). Not: `bybitOf('PUMP')` yanlış sembol üretiyor (Bybit'te `PUMPFUNUSDT`); `backtest/sweep.mjs`
  ana modül kontrolü bu Mac'in yolunda (`~`) sessizce çalışmayabilir. İkisi de düzeltilmedi.

## 19.11.2026 (yerel oturum) — dört istek: mesaj biçimi, arkadaş sistemi aktarımı, sinyal mumu penceresi, tekrar engeli
- **İlk sinyal mesajı:** seviyeler başlığın altında, her biri ayrı satır ve tek sayı `<code>` (dokun-kopyala); sonda tek "Çıkış" satırı (`bot/telegram.js` `formatSetup`).
- **Sinyal mumu penceresi (canlı takip düzeltmesi, `bot/plan.js` `windowTrack`):** bekleyen plan, sinyalin gönderildiği 4H mumun kalanında hiç kontrol
  edilmiyordu (JTO 18.11: gönderim 17:45 UTC, 18:45 15m mumu girişe değdi, kullanıcının gerçek emri doldu, kâğıt "bekliyor"; TIA / SOL / XRP'deki
  `borsa_doldu_kagit_bekliyor` sapmasının nedeni). Artık gönderimden sonra açılan 15m mumlarla işleniyor. Gerçek OKX mumlarıyla yeniden oynatma:
  JTO eski takip dolum 19.11 04:00 → yeni 18.11 18:45. Motor (backtest) değişmedi; parity testi geçiyor. **19.11 öncesi ve sonrası canlı dolum
  sayıları aynı havuzda toplanmaz** (dolum oranı artar). Sınır: gönderimi içeren 15m mumu sayılmaz (ilk ≤ 15 dk'daki dolum görülmez). Dağıtımda son
  ~50 saatte gönderilmiş bekleyen planlar geriye dönük "giriş" mesajı üretebilir. Demo emrinin dolmaması (fiyat girişe yalnız değdi) Bybit demo
  eşleştirmesidir, düzeltilemez. Bıçak koruması (`KNIFE_GUARD=1`) açıkken hızlı gelişte kâğıt hâlâ teyit bekler → gerçekle birebir için kapatmak kullanıcı kararı.
- **Tekrar engeli genişledi (`sameOpen`, aynı `DEDUP_WAITING` bayrağı):** "aynı dakikada iki BNB erken hedef mesajı" hata değil, iki ayrı plandı
  (593,282 dolmuşken 593,314 gönderildi). Artık `active` / `confirming` plan da engeller; `early` / `tp1` engellemez.
- **Arkadaş sistemi aktarımı (`FRIEND_WAVE`, varsayılan KAPALI; kullanıcı açacak):** `bot/friend.js`, kayıt `docs/signals/friend.json`. Güncel sayım
  (19.11): 4H short 15 / 15 (+20,0R, 8'i SOL, BTC 82,9k → 63,8k döneminde), long 8'de 1 (−4,2R); açık short stopları %7–16. Kanıt değil; ileriye
  dönük sayım bu dosyada birikecek.
- Testler: 538 (535 geçti, 1 bilinen `levels` hatası, 2 todo).
- **Bekleyen:** ilk canlı turda yeni mesaj biçimini ve pencere dolumunu logdan kontrol et · `FRIEND_WAVE` kullanıcı kararı · `KNIFE_GUARD` kararı.

## 20.11.2026 (yerel oturum) — "PSL AI" indikatörü incelendi; ön kayıt TASLAĞI
- Kullanıcı isteği: Kripto Pusulası yayınındaki (youtube `OTQdTZl1U0s`) "PSL AI" TradingView indikatörünü yeniden üretip ölçmek.
- Bulgu: kaynak kodu kapalı. Yayımlanan tek kural 8 ölçütlü puan (MACD, RSI, Stokastik, hacim, mum yönü, EMA50 / 169, ADX + DI, CCI); v2
  işlem planının tetikleyicisi ve ATR katsayıları yayımlanmamış. Yayındaki getiriler yazarın kendi tablosu: stop kapanışta ama seviyeden
  yazılıyor, aynı mumda TP1 + stop = kazanç, zaman dilimine göre geçmişe kalibrasyon, komisyon toplam %0,05, kayma / fonlama yok.
- `docs/arastirma/on-kayit-psl-ai.md` **taslak** (Aşama A: yayımlanmış puan + 1D uyumu, 4H, kendi çıkış planımız; Aşama B: betiğin gerçek
  seviyelerini TradingView'den okumak). **Ölçüm koşulmadı; kullanıcı onayı bekleniyor.**
- **Onay (20.11) ve sonuç:** Aşama A **GEÇMEDİ** (eğ +0,007R PF 1,01 hedge'li −0,035, n 3.087 · doğr −0,072R PF 0,86 hedge'li −0,064, n 2.374).
  Aşama B: TradingView misafir grafiğine betik eklenemedi (hesap gerekli, tarayıcıda oturum yok) → betik sayfasındaki grafik görüntüsünden
  plan yapısı okundu (üst TF uyumu, 50 mum kırılımında kapanışla giriş, stop 2 ATR, hedefler 1 / 1,5 / 2,5 / 3,5R) ve ön kayda yazıldı. Klon
  **GEÇMEDİ** (−0,003 / +0,017R, hedge'li eksi; n 672 / 453) ve betiğin 10 BTC işleminden yalnız 3'ünü üretti → "betikten esinlenen kural".
  Asıl bulgu: aynı işlemler yazarın muhasebesiyle +0,20…+0,29R. Kayıtlar: `psl.json`, `bulgular.md`, `tuzaklar.md` (madde 9), CLAUDE kapananlar.
  Testler 572 (569 geçti, 1 bilinen `levels`, 2 todo). Açık: kullanıcı isterse betiğin kendi işlem listesi (TradingView'e kendisi giriş yaparsa) gerçek muhasebeyle yeniden hesaplanır.
- **Betiğin kendi işlemleri denetlendi (20.11, kullanıcı iş bilgisayarından tablo görüntülerini gönderdi):** 5 coin × son 9–10 işlem = 46 işlem,
  Binance 4H mumlarıyla yeniden oynatıldı (`docs/arastirma/psl-denetim/`). İşlem planı birebir çözüldü (giriş = tetik mumu kapanışı, stop 2 × ATR14,
  hedefler 1 / 1,5 / 2,5 / 3,5R, taşımalı stop) → 46 / 46 K/Z tabloyla aynı. Aynı işlemler: yazarın tablosu +2.936 $ · stopta kapanış fiyatından
  çıkış + gerçekçi maliyet −1.777 $ · borsada stop emri 0 $. Tetikleyici hâlâ bilinmiyor. LINK görüntüsü bekleniyor (gelirse eklenir).


## 20.11.2026 (yerel oturum, akşam) — yol engelleri: madde 8 TP2'ye kadar liste + grafik kutuları + gölge etiket
- Kullanıcı isteği: fib kesişimi (ve diğer presetlerde) girişten TP1 / TP2'ye giden yolda FVG / iFVG / OB / likidite var mı görünsün. Karar (kullanıcı onayı):
  puana ve 9. maddeye girmez; madde 8 genişler, grafikte çizilir, kayda gölge etiket yazılır.
- `src/scan/checklist.js`: `pathObstacles(plan, smc)` (engel = ters FVG / iFVG / OB / breaker, giriş + 0,1 ATR → TP2; likidite = işlem yönündeki alınmamış
  EQH/EQL, PDH/PDL/PWH/PWL "yakın" → "olası dönüş noktası", karara girmez; R uzaklığı, TP1 öncesi / sonrası; hedef likiditenin ≤ 0,3R ötesindeyse uyarı),
  `pathDetail`, `pathOverlay`. **Madde 8'in ✓/✗ kuralı değişmedi** (eski ölçümle karşılaştırılabilir; 3000 rastgele durumlu test).
- Tarayıcı: ayrıntıda "Yol engelleri" kutusu (varsayılan açık), grafikte turuncu kutu (TP1 sonrası açık turuncu) + camgöbeği kesikli likidite çizgisi,
  kontrol listesi kartında liste. Yerelde gözle doğrulandı (BTC 15m long: 0,0R iFVG · 1,3R OB · 1,7R FVG TP1 sonrası; konsol hatası yok).
- Bot: `shadow.pathN1 / pathN2 / pathFirstR / pathLiq` (yalnız kayıt; puan, plan, mesaj değişmez). 13.12 değerlendirmesinde n yeterliyse tek ön kayıtlı test.
- Testler 580 (577 geçti, 1 bilinen `levels`, 2 todo). Açık: ilk canlı turda gölge alanlarının dolduğunu kontrol et.

## 20.11.2026 (yerel oturum, akşam 2) — takip listesine erken hedef (botun 3 kademesi)
- Kullanıcı isteği: ★ takip kayıtlarında yalnız TP1 / TP2 vardı. `src/watch/watch.js`: `WATCH_EARLY` (pct 1,2 · %50 · TP1'de %25 · stop erkene; bot `EARLY_TP`'nin
  kopyası, Variables değişirse elle güncellenir), `watchEarlyOf` (erken hedef giriş ile TP1 arasındaysa eklenir; **tüm TF'lerde**, bot yalnız 4H), `watchR`
  erken hedefli kayıtta `signals-lib` `finalR / planOpenR`. Elle kayıtta isteğe bağlı "Erken" kutusu. **Eski kayıtlar değişmez** (alan yoksa eski kural).
- Arayüz: tarama satırı, ayrıntı, takip kartı ve ayrıntısında Erken (fiyat · R · pay), grafikte sarı Erken çizgisi, "Erken hedef görüldü" durumu / bildirimi.
  Yerelde gözle doğrulandı (ETH 4H long: giriş 1.751,19 → erken 1.772,20 = 0,46R; konsol hatası yok).
- Bulunan sorun: `app.js` yeni dışa aktarım isterken tarayıcı eski `watch.js`'i önbellekten verince sayfa hiç açılmıyordu → `app.js` içinde
  `watch.js?v=11` ve `checklist.js?v=11` (index `app.js?v=11`). Bu iki modüle yeni dışa aktarım eklenince sürümü artır.
- Testler 588 (585 geçti, 1 bilinen `levels`, 2 todo).

## 21.11.2026 (yerel oturum) — tarayıcıda check list süzgeci + satır rozeti
- Kullanıcı isteği: sonuçlar yalnız check list'i tutanları göstersin. "Min puan"ın yanında **Check list** seçici (Hepsi / ≥ 4…7 ✓ / 8 / 8; `settings.minCheck`),
  her satırda "✓ n/8" rozeti. Hesap tarama bitince arka planda (`computeChecklists`, 4 eşzamanlı; üst TF mumu coin başına bir ek istek); plansız satır süzgeçte gizlenir.
- Yerelde doğrulandı (ICT giriş, 15m + 4H, Cumartesi): 86 sonuç → ≥ 6 ✓ ile 16; 8 / 8 = 0 (hafta sonu "hafta içi" maddesi ✗, en fazla 7). Konsol hatası yok.
- ✓ sayısı kanıtlanmış kalite ölçüsü değil (3 madde sağlam, diğerleri zayıf / tutarsız); süzgeç yalnız görünüm. `app.js?v=12`, `checklist.js?v=12`.
- Testler 589 (586 geçti, 1 bilinen `levels`, 2 todo).

## 21.11.2026 (yerel oturum, devam) — sinyal kartını resim olarak paylaşma
- Kullanıcı isteği: tarama sonucundaki sinyali arkadaşına kart olarak göndermek. "⤴ Paylaş" düğmesi sonuç satırında, ayrıntıda, ★ takip kartında ve takip ayrıntısında.
  `src/ui/share-card.js`: `shareCardModel` (saf), `drawShareCard` (Canvas 2D, 1080 × ≈ 1368 px; başlık + check list rozeti + puan, giriş / stop / erken / TP1 / TP2
  ve R'leri, 90 mumluk grafik + seviye çizgileri, ilk 6 yapı, "kâğıt işlem · yatırım tavsiyesi değildir"), `shareCard` (telefon: `navigator.share` dosyayla;
  masaüstü: panoya kopya → olmazsa PNG indir). Harici kütüphane yok; resimde not / kişisel veri yok. Tıklama zinciri senkron (iOS kullanıcı hareketi şartı).
- Yerelde doğrulandı: kart çizimi (BCH 15m short, erken hedefli), düğmeye basmak satırı seçmiyor, konsol hatası yok. **Doğrulanmadı:** iPhone paylaşım menüsü
  (kullanıcı deneyecek), masaüstünde panoya kopya / indirme yolu, WhatsApp'ın resim + metni nasıl aldığı. `app.js?v=13`, `styles.css?v=4`, `share-card.js?v=1`.
- Testler 596 (593 geçti, 1 bilinen `levels`, 2 todo).

## 22.11.2026 (yerel oturum) — iki soru, kod değişikliği yok
- **Hatırlat (kullanıcı kararı bekliyor):** takip listesi olayları (girdi, erken hedef, TP1 / TP2, stop, girişsiz kaçtı) uygulama kapalıyken de bildirilsin.
  Öneri: bot her turda ☁ buluttaki takip listesini okur, Telegram'a "⭐ Takip" mesajı atar, durumu aynı dosyaya geri yazar (bayrak `WATCH_NOTIFY`, varsayılan
  kapalı; özel depoya okuma-yazma anahtarı Secrets'a kullanıcı ekler). Web push önerilmedi (iOS aboneliği düşürüyor, yine 15 dk tura bağlı). Sonraki oturumda sor.
- Tarama sıklığı sorusu (15 dk → 5 dk): tarama dış zamanlayıcıyla `workflow_dispatch` olarak geliyor (GitHub cron'u günde birkaç kez çalışıyor), koşu ≈ 65 sn,
  depo herkese açık (Actions dakikası ücretsiz). Cevap kullanıcıya verildi; karar yok.
- **Ek (aynı gün):** kullanıcının takip ettiği işlemler 5m / 15m (scalp); 15 dk tur yetmiyor, 4H tarama sıklığı sorun değil. Güncel öneri: 4H taramaya dokunmadan
  **ayrı, hafif bir takip iş akışı** (yalnız takip listesindeki coinler, dış zamanlayıcıyla 1–2 dk'da bir, olay olunca Telegram + özel depoya durum). Gecikme ≈ 1–3 dk.
  Anlık gereken seviyeler için TradingView / Bybit alarmı. Karar kullanıcıda.

## 22.11.2026 (yerel oturum, devam) — ⭐ takip bildirimi (uygulama kapalıyken), bayrak kullanıcıda
- Kullanıcı onayladı; mesaj **kişisel** sohbete (sabah özetiyle aynı `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`), ortak sinyal kanalına değil.
- Yeni: `.github/workflows/watch.yml` (`workflow_dispatch` + yedek `*/5` cron, `vars.WATCH_NOTIFY == '1'` değilse iş başlamaz, ana depoya commit yok),
  `bot/watch/{notify.js,run.mjs}`, `src/watch/refresh.js` (sayfa ile botun ortak yenileme mantığı; `app.js?v=14`), `tests/watch-notify.test.js` (19).
- Çift bildirim engeli: özel depodaki `watch.json` → `meta.watchNotify.sent` (kayıt başına bildirilmiş aşamalar). Önce defter yazılır, sonra gönderilir;
  yazma başarısızsa mesaj gitmez, gönderim kesin başarısızsa defter geri alınır. İlk koşu sessiz (defter kurar); 12 saatten eski aşama bildirilmez.
- Gizlilik: Actions logu herkese açık → yalnız sayı / hata sınıfı yazılır (testle kilitli). `WATCH_REPO` da Secret.
- **Kullanıcıda:** Secrets `WATCH_REPO`, `WATCH_TOKEN` · Variables `WATCH_NOTIFY=1` · cron-job.org'da `watch.yml/dispatches` görevi (2 dk) · ☁ eşitleme açık.
- **Doğrulanmadı:** iş akışı gerçek Actions'ta hiç koşmadı; ilk koşuda logu ve ilk mesajı kontrol et. `mfe` gibi alanlar değişince özel depoya yazma sıklığını say.
- Testler 615 (612 geçti, 1 bilinen `levels`, 2 todo).

## 22.11.2026 (yerel oturum, devam 2) — takip bildirimi çalışıyor; arkadaş sistemi kaynağı "ilk 50 coin 4H"
- **Takip bildirimi canlı:** kullanıcı Secrets / Variables / cron-job.org'u kurdu; `watch.yml` 2 dk'da bir geliyor (koşu 9–14 sn), bulutta 1 açık kayıt
  okunuyor, olay yokken özel depoya yazılmıyor. Gerçek Telegram mesajı henüz görülmedi (ilk olayda kontrol).
- **Arkadaş sistemi (`FRIEND_WAVE=1` canlıda):** kaynak `data/4h` → `data/r50-4h` (`FRIEND_SOURCES`, varsayılan `r50-4h`; `FRIEND_SOURCE` Variables ile
  geri alınır). Geçiş koşusunda yeni dosyadaki açık pozisyonlar yalnız "görüldü" sayılır (çift DOGE / AVAX mesajı olmasın); eski kaynaktan açık 3 short
  (SOL, DOGE, AVAX, 22.11 08:31) kapanana kadar eski dosyadan izlenir (`syncFriendLegacy`). Kuru deneme canlı kayıt + gerçek dosyalarla: 0 yeni, 0 kapanış, 3 açık.
- Yeni hesabın sayımı (17–22.11): kapanan short 5 (4 kazanç, 1 stop; sitede BTC iki satır), +4,64R; açık short 5; stoplar %8–22; evrende küçük coinler
  (DGAI, PIEVERSE, AKE, XPL). Kanıt değil (n 5, tek düşüş haftası). İlk canlı turda log satırı `Arkadaş sistemi [r50-4h]` kontrol edilecek.
- Testler 621 (618 geçti, 1 bilinen `levels`, 2 todo).
- **Sinyal sayfasında "🌊 Arkadaş sistemi" bölümü** (`signals.html`, "Son kapananlar"dan sonra; `src/ui/friend-lib.js`, `tests/friend-lib.test.js`): `friend.json`'daki
  aktarılan short'lar (özet kutucukları + tablo), bizim istatistiklere karışmaz. Yerelde doğrulandı (3 açık kayıt, taşma yok). Testler 626 (623 geçti, 1 bilinen, 2 todo).

## 22.11.2026 (yerel oturum, akşam) — taramada BTC yönü süzgeci (`btcTrend`), geçersiz araştırma isteğinin reddi
- **Araştırmacının "araç hatası" bulgusunun kök nedeni:** taramada `trend` alanı yalnız `adx | ema | both` (coin'in kendi ADX / EMA200 süzgeci). Denetçi BTC
  yönü için `trend: "with" / "against"` yazınca değer sessizce yok sayıldı, varyant temel düzenle birebir aynı koştu (fark 0,00R). Hata değil, eksik alan.
  `btc-trend-with` ve `btc-trend-against-sanity` isteklerinin sonuçları **geçersiz** (BTC yönü hiç ölçülmedi).
- Yeni: `backtest/sweep.mjs` `passes(…, btcDaily)` + varyant alanı `btcTrend: with | against` (BTC günlük kapanış ↔ EMA50, yalnız kapanmış günler; seri yoksa
  elenir; `liveCheck` `btcRegime` ile aynı tanım, iki yönde). Varsayılan tarama listesine **eklenmedi** (ön kayıtsız ölçüm olmasın); `--variants` / araştırma
  kuyruğuyla kullanılır. `bot/review/auditor.js`: `VARIANT_ENUMS`, `parseVariantSpec` listede olmayan `trend` / `htfTrend` / `btcTrend` değerinde isteği tümden
  reddeder; denetçi istemine alan açıklaması eklendi.
- `CLAUDE.md` canlı ayar satırı Variables ile eşitlendi: **`KNIFE_GUARD=0` (kullanıcı, 20.11 10:13 UTC)**, `DEDUP_WAITING=1`, `FIB_ALERT=0` (14.11'den beri).
  Denetçi kural setini 20.11'den yeniden sayıyor (22.11 06:00: 4 sinyal, 4 dolmadı).
- **Açık:** araştırmacının temel düzeni (`bot/research/researcher.js` `BASE_LAYOUT`) hâlâ eski ayarda (bıçak koruması açık, erken %80); canlı = koruma kapalı,
  %50 + 3 kademe → denetçinin günlük "beklenti satırı uyuşmuyor" uyarısının kaynağı. Eşitleme kullanıcı kararı bekliyor. · Not: `htfTrend: 'off'` taramada
  `notAgainst` gibi davranıyor (kapatmıyor); `legacy-config-replay-12m` isteği bu yüzden istenenden farklı koşmuş olabilir. · Deney B CSV'leri bekleniyor.
- Testler 627 (624 geçti, 1 bilinen `levels`, 2 todo).

## 22.11.2026 (yerel oturum, gece) — araştırmacı temel düzeni canlıya eşit; `htfTrend: off`; Bybit verisini oturum çekiyor; Deney B sayımı
- **Kullanıcı kararları:** (1) araştırmacının temel düzeni canlıya eşitlensin, (2) `htfTrend: 'off'` gerçekten "süzgeç yok" olsun, (3) Bybit CSV verisini oturum çeksin.
- `bot/research/researcher.js` `BASE_LAYOUT`: bıçak koruması yok, 3 kademe (`tp1Portion 0,5 · midTp · midPortion 0,25 · midStopToTp1`). Hipotez erken payı
  büyütürse (erken + ara ≥ %100) ara kademe alanları düşer. Variables değişince elle güncellenir. Sonraki araştırma raporunun "base" satırı öncekilerle
  karşılaştırılamaz (düzen değişti). `backtest/sweep.mjs`: `htfTrend: 'off'` artık süzgeç uygulamıyor (önce `notAgainst` gibi davranıyordu).
- **`tools/trades/fetch.mjs` (yeni):** Bybit v5 `closed-pnl` + `order/history` → `rtable.mjs` biçiminde CSV (`tools/trades/*.csv`, gitignore). Yalnız iki GET yolu
  (testle kilitli), anahtar Mac anahtar zincirinden, loglanmaz. Öğrenilenler: site dışa aktarımındaki emir kimliği = `orderId`'nin **son** 8 karakteri ·
  API iptal / devre dışı emirleri yalnız son ≈ 2–3 gün için veriyor (22.11'de 20.11'den eskisi yok) → `--merge <eski dışa aktarım>` · **giriş emrinin `stopLoss`
  alanı plan stopunu veriyor** (114 / 114 giriş emrinde dolu; site dışa aktarımında yok) → `sl:` önekli yapay satır; stopsuz pozisyon 37 → 3 · fonlama API'de yok
  (0 yazılır) · 17.11 P&L dosyasındaki saatler UTC + 1'di (API UTC; emir saatleri iki kaynakta aynı).
- **Deney B sayımı (10–22.11, 50 pozisyon; hedef 30 aşıldı):** 35 artı / 15 eksi, toplam +24,09 $. İlk stopu bilinen 49'unda ort. **+0,47R** (toplam +23,2R,
  kazanma %71); en büyük tek işlem (BNB +12,0R) hariç **+0,23R** (n 48). Short n 45 +0,61R · long n 4 −1,08R (dördü de kayıp) → sonuç **yön etkisi** (düşüş dönemi),
  kenar kanıtı değil; n < 100 = sonuçsuz. Ort. kazanan +1,04R (n 35) / ort. kaybeden −0,95R (n 14). 10–17.11 n 30 +0,59R · 18–22.11 n 19 +0,29R.
  Kural sapmaları: stop < %1 sekiz işlem (ort. +1,62R ama BNB dahil; kazanma %50) · risk > 2,5 $ yedi işlem (4'ü 10.11) · 1 tasfiye (ICP). Medyan risk 1,10 $.
  İlk stop değişince eski satırların bir kısmı da değişti (ör. PENDLE 03.11 +5,00R → +0,16R; önceki "taşınmış stop"u ilk stop sanıyordu) → 17.11 ara bakışındaki
  R'ler (n 16, +0,63R) bu sayımla değiştirildi. Etiket (kendi / arkadaş / bot / izlenen) çıkarılmadı: emir geçmişinde yok, kullanıcı işaretlerse eklenir.
- Testler 632 (629 geçti, 1 bilinen `levels`, 2 todo).
- **Karar (kullanıcı, 22.11 gece):** Deney B **aynı kurallarla sürüyor** (30 işlem hedefi aşıldı ama 49'un 45'i short; long sayısı artana kadar sonuç yorumlanmaz). Sonraki sayım `tools/trades/fetch.mjs` ile; kural sapmaları (stop < %1, risk > 2,5 $) o sayımda yeniden bakılır.
- **Takip listesi geçmişi (kullanıcı sorusu, 22.11 gece):** özel depodaki `watch.json` yalnız güncel listeyi + silinenlerin kimliğini tutar; silinen kayıtların **içeriği
  depo geçmişinde** (16.11'den beri 288 sürüm) duruyor ve oradan yeniden kurulabiliyor (16.11 öncesi yalnız tarayıcıdaydı, yok). 15–22.11: 42 kayıt (5m 13 · 15m 24 ·
  1H 3 · 4H 2; 37 short), **26'sı girişsiz kaçtı (%62)**, 4'ü hâlâ bekliyor, 12'si doldu: ort. +0,92R, 11 artı / 1 eksi (PUMP üç kez eklenmiş → bağımsız 10). Bırakılan
  açık kayıtlar OKX mumlarıyla sonuna kadar oynatıldı. Kâğıt R, maliyetsiz; n < 30, tek düşüş haftası, 10 / 12 short → **iddia yok**. Betik kalıcı yazılmadı (tek seferlik).

## 22.11.2026 (yerel oturum, gece 2) — takip geçmişi performans aracı; "neden girişsiz kaçıyor" tanısı
- **Yeni araç (kullanıcı isteği):** `tools/watch/history.mjs` + `history-lib.mjs` (`tests/watch-history.test.js`, 7). Özel deponun git geçmişinden tüm ★ takip kayıtlarını
  (silinenler dahil) yeniden kurar, aynı planın tekrarlarını ayıklar, bırakılan açık kayıtları OKX mumlarıyla sonuna kadar oynatır, performans + kırılım (TF, yön, sinyal,
  check list, etiket, stop %, girişe uzaklık, pFill) basar. Depo adı dosyalara yazılmaz (`--repo` / `WATCH_REPO`; ad yerel oturum belleğinde). Çıktı `tools/watch/out/` (gitignore).
- **Sayım (15–22.11, tekrarsız 39 kayıt; 35'i fib kesişimi 0,618×1,272):** dolan 10 (ort. +1,02R, net +0,96R, 9 artı / 1 eksi), girişsiz kaçan 26, bekleyen 3. n < 30 → iddia yok.
- **Kaçma tanısı (fib kesişimi, kapanmış 33: dolan 9 / kaçan 24) — betimleme, kural değil:** planın TP1'i itkinin ucu (P1); kurulum B noktası oluşunca göründüğü için
  eklerken fiyat çoğu zaman itki ucuna girişten daha yakın. Kaçanlarda medyan: TP1'e 1,2 ATR, girişe 2,6 ATR (dolanlarda 1,6 / 2,0). Eğilimsiz rastgele yürüyüşte
  "önce girişe dokunma" olasılığı (`pFill`) toplamı 13,3 → gerçekleşen 9. **pFill < 0,3 olan 12 kaydın 0'ı doldu**; ≥ 0,3 olan 21'in 9'u. Kaçanların 15'i giriş
  mesafesinin dörtte birini bile geri almadı; kaçış medyanı 4 mum / 53 dk. 20.11'de 14 kaydın 11'i kaçtı (tek düşüş hareketi, hepsi short → kümelenme).
  Okuma: "hedefe gitti" çoğu zaman 1–1,5 ATR'lik itki ucunun yeniden görülmesi; kaçırılan büyük kazanç değil. Piyasa girişi / yakın giriş fib kesişiminde daha önce
  ölçülüp kapandı (giriş biçimi) → yeniden ölçülmez. Dolanlar "düzeltmesi derinleşenler" olduğundan dolum, kazanç hakkında bir şey söylemez (seçilim).
- Testler 639 (636 geçti, 1 bilinen `levels`, 2 todo).
- **"Dolma şansı" rozeti (kullanıcı onayı, 22.11 gece 2):** tarayıcı sonuç satırında `Dolma ~%N` (`src/scan/fillchance.js`, test `tests/fillchance.test.js`; takip geçmişi aracı aynı işlevi kullanıyor). Kırmızı < %30 · sarı < %50 · yeşil; fiyat bölgedeyse yok. Görünüm, kural değil. `app.js?v=15`, `styles.css?v=5`, `fillchance.js?v=1`. **Tarayıcıda gözle doğrulanmadı** (yalnız testler + sözdizimi); kullanıcı telefonda bakacak. Testler 640 (637 geçti, 1 bilinen, 2 todo).

- 23.11.2026 (yerel oturum, sabah) **OKX ↔ Bybit dolum farkı (kullanıcı gözlemi: OKB 4H short, giriş 82,9295):** 5 dk mumları: 05:20 UTC tepe OKX 82,96 / Bybit 82,89 →
  OKX girişi 0,03 $ (%0,04) geçti, Bybit 0,04 $ altında kaldı ("değdi geçti" dolumu); 05:40'ta ikisi de 83,1 üstü. Bybit OKB 24s hacmi ≈ 0,26 M$ (OKX ≈ 16 M$).
  Demo kaydı (17.11'den beri): kâğıtta dolan 17 emirden 16'sı Bybit demoda da doldu (n küçük, oran iddiası yok). **Eklendi (kullanıcı onayı):** demo koşucusu
  teyit satırları (`bot/exchange/demo.js` `pendingNote`, olaylar `bybit_bekliyor` / geç `dolum` / `iptal` + `msg`; bekleyen emirlerin Bybit son fiyatı da okunuyor).
  **Bekleyen:** Mac'teki `~/.config/kripto-demo/env` dosyasında `TELEGRAM_*` satırı YOK → kullanıcı ekleyene kadar mesaj gitmez (kayıt demo.json'a yazılır).
  Açık öneriler (karar yok): emir fişinde OKX − Bybit farkı kadar giriş düzeltmesi; Avrupa sunucusu (fiyat araştırması yapıldı, sonuç sohbette). Testler 641 (638 geçti, 1 bilinen `levels`, 2 todo).
- 24.11.2026 (yerel oturum) **23.11 ters yakalanma + eşzamanlı pozisyon sınırı (kullanıcı sorusu; yeni ölçüm yok, canlı kayıt sayımı + mevcut tarama satırları):**
  Canlı 4H kâğıt kaydı 13–21.11: 29 kapanış **+8,9R** (28'i short); **23.11: 20 short, −16,3R** (17 stop, 3 başabaş) → küm. −7,4R. 20'sinin hepsi 23.11 03:00–13:45 UTC'de
  doldu, 17 stop aynı 4H mumunda (12:00 mumu: BTC 61.396 → tepe 64.570 → kapanış 62.862; sonraki mum 61.233'e geri döndü = iğne). En çok eşzamanlı dolu pozisyon 19 (hepsi short).
  Tarama (12 ay, `sweep.json` 22.11, aynı kurulumda taban ↔ "aynı yönde ≤ N açık"): ≤ 5 → eğ n 499 → 337, ort. 0,039 → 0,035R, toplam 19,6 → 11,9R, maks. düşüş 7,2 → 6,2R ·
  doğr n 484 → 227, ort. 0,106 → 0,089R, toplam 51,4 → 20,2R, maks. düşüş 18,4 → 10,1R. Yani sınır işlem başına R'yi değiştirmiyor (seçim değeri yok, 13.11 bulgusuyla aynı),
  toplam kazancı ve en kötü düşüşü birlikte küçültüyor (mutlak R'ler iyimser kurulumdan; yalnız taban ↔ sınır farkı okunur). Canlı kayıtta geriye dönük oynatma (kanıt değil,
  tek olay): 26.10–23.11 n 124 sınırsız −2,8R · ≤ 10 → +6,1R · ≤ 5 → +8,2R · ≤ 3 → +2,1R; ≤ 10 sınırı 23.11'e kadar hiç devreye girmedi. Öneri (karar kullanıcıda):
  sınır N = katlanılabilir tek günlük kayıp ÷ işlem başı risk; bot için Variables bayrağı (varsayılan kapalı) henüz yazılmadı.
- 24.11.2026 **Ters gün ölçümü (ön kayıtlı, koşu 45393710134; ayrıntı `bulgular.md` son madde, `docs/backtest/cluster.json`):** 12 ayda brüt kaybın %47'si 8 günden (günlerin %6'sı);
  aynı yönde ≤ 5 açık sınırı ort. R'yi düşürmeden (−0,05 → ≈ 0) en kötü günü −14,9 → −5,3R, en kötü 7 günü −21,4 → −9,8R yaptı, işlem sayısı 403 → 254. Pazartesi: sonuçsuz, işaret yok.
  **Bekleyen karar (kullanıcı):** bota `aynı yönde en çok N açık` Variables bayrağı (varsayılan kapalı) eklensin mi, N kaç. Testler 645 (642 geçti, 1 bilinen `levels`, 2 todo).
- 24.11.2026 **`MAX_OPEN_SAME` bayrağı eklendi (kullanıcı kararı: N = 10; `bot/shadow.js` `openCapHit`, `bot/run.mjs` gönderim döngüsü, `scan.yml`; varsayılan kapalı).**
  **Kullanıcı Variables'a `MAX_OPEN_SAME=10` girene kadar sınır yok.** Sayım: bekleyen + dolmuş, kapanmamış aynı yönlü planlar (taramadaki `capTrades` tanımı); red nedeni "aynı yönde açık sınırı".
  **Koşullu hedge ölçümü (ön kayıtlı): sonuçsuz**, kazanç artırmıyor, ≤ 10 üstüne en kötü günü −9,5 → −7,5R yapıyor (ayrıntı `bulgular.md` son madde). Testler 647 (644 geçti, 1 bilinen `levels`, 2 todo).

## 25.11.2026 (yerel oturum) — kayıpların saati ↔ killzone'lar (ön kayıtlı; sonuçsuz)
- Kullanıcı sorusu: kayıplar Asya → Londra / Londra → New York geçişlerinde mi geliyor? Ön kayıt `docs/arastirma/on-kayit-killzone.md`, betik `backtest/killzone.mjs`, sonuç `docs/backtest/killzone.json`.
- İlk koşu geçersiz (stopların %67'si eşleşti; artefakttaki plan dosyası taramanın plan kümesiyle aynı değil) → tarama dökümüne `stop` eklendi, koşu 45570880028 ile tekrarlandı (eşleşme %100).
- Bulgu: 128 tam stopun %33,6'sı killzone'da (zaman payı %25, BTC oynaklık payı %25,3), ama fazlalık iki günden (10.09: 10 stop, 16.05: 7 stop); onlar hariç %23. Eğitimde Londra, doğrulamada New York ağırlıklı → kararlı bir saat yok.
  Dolumu killzone'da olan işlemler: sonuçsuz (n 52 / 82), fark yön değiştiriyor (+0,11 / −0,17R). Canlıda 39 stopun 27'si killzone'da, 17'si 23.11'in tek mumu.
- Düzeltme: 24.11 ölçümlerinde "12 ay" dediğim dönem aslında ≈ 8 ay (16.03–19.11.2026); sayılar değişmedi.
- `MAX_OPEN_SAME=10` kullanıcı tarafından Variables'a girildi (24.11 12:42 UTC; `gh variable list` ile doğrulandı). Testler 651 / 648 geçti (1 bilinen `levels`, 2 todo).
- Ölçülmeyen: ABD veri açıklama saatleri (08:30 NY) takvimi; kullanıcı isterse ayrı ön kayıt.


## 30.11.2026 (yerel oturum) — denetçinin beklenti satırı bugünkü canlı düzene birebir
- Durum (24–30.11): `MAX_OPEN_SAME=10`'dan beri 12 sinyal / 10 kapanış (8 erken kâr, 2 stop), −0,73R (n küçük). Ajanlar Temkinli 304,8 $ (4 işlem) / Agresif 298,5 $ (14), `reviews` 0.
  Momentum +%2,0, maks. düşüş %1,3; sonraki dengeleme 07.12. Araştırmacı 29.11: `btcTrend=with` sonuçsuz (n 73), öneri yok.
- Denetçinin 30.11 uyarısı ("expected %80, ortam %50/%25") **addan kaynaklanıyordu**: birleşim adı ezilen taban adımını ("elle yönetim %80") taşıyor, parametreler canlı
  3 kademeydi. Gerçek farklar: satırda bıçak koruması açıktı (canlıda 20.11'den beri kapalı), aynı yönde ≤ 10 sınırı ve canlı TF/yön kuralı yoktu.
- Eklendi: tarama satırı `LIVE_NAME_C` "canlıya eşit (bugün)" (bıçak koruması yok + ≤ 10 açık + canlı kurallar + 3 kademe); `expectedOf` önce onu seçer ve
  düzeni `setup` alanında verir; denetçi istemi addan değil `setup`'tan okur. Tarama koşusu 46508682153 (8 ay, bölünme aynı):
  **eğ n 161 +0,003R (PF 1,01) / doğr n 190 −0,017R (PF 0,94), hedge'li −0,023 / −0,092R → kenar yok** (önceki "canlıya eşit" A: −0,034 / −0,060R). A ↔ C farkı iki
  değişikliği birden içerir (bıçak + sınır), ayrıştırılmadı; tek tarama, karar dayanağı değil. Testler 651 / 648 geçti (1 bilinen `levels`, 2 todo).
- Bekleyen: sonraki denetim (01.12 06:00 UTC) yeni satırı kullanmalı, uyarı kalkmalı → "devam edelim"de `review.json` `latest.findings` bak. Demo env'e `TELEGRAM_*` (kullanıcı).

## 07.12.2026 (yerel) — arkadaşın botu, Top50 4H ikinci bakış
- Ham veri (`data/r50-4h`, `r50u-4h` account_state.json) OKX 15m mumlarıyla doğrulandı: 118 giriş/çıkış gerçek. Kazanç BTC −%28 düşüşünden:
  hedge'li R r50-4h +13,1 (short ≈ 0, long +12,8 / n 13), limitsiz −18,3. Komisyon modellenmiyor ama stop geniş (%13–15) → etkisi ≈ 0;
  "+ komisyon" görünen alan fonlama. Sayfa bakiyesi kısmi kâr ayağını eksik yazıyor. Ayrıntı `bulgular.md` 07.12. Kod değişmedi.
- **HW ön kurulum uyarısı (aynı gün, kullanıcı isteği):** arkadaşın 4H giriş mantığı birebir JS'e taşındı (`src/scan/hasanwave.js`: ATR% ölçekli
  zigzag, dalga 0-1-2 geri çekilme 0,5–0,886, dalga-1 iç yapı, 1D SMA50 yön süzgeci, stop p2 ± 0,382·W1, TP 1,272/1,618/2,0·W1; 4 dev
  taranır) + `bot/hwalert.js` ("⏳ hazır" tetik seviyesiyle / "🔄 güncellendi" / "▶ tetiklendi"). Bayrak `HW_ALERT` (varsayılan 0) —
  **kullanıcı Variables'ta açar**. Doğrulama: arkadaşın 15 açık işleminin 15'inde yön + TP + stop birebir. Sınır: arkadaşın öğrenen ajanı dev'i
  rastgele seçtiği için 15 işlemin 10'unda kurulum girişten ≥ 15 dk önce zaten tetiklenmişti (gerçek "hazır" ön uyarısı 5'inde). Bilgi amaçlı;
  bu aile ölçülmedi (yalnız canlı kayıt, BTC düşüşü). Testler 662 (660 geçti, 2 todo).

### 08.12.2026 — HW uyarıları kişisel sohbete
- Kullanıcı isteği: "HW kurulum hazır / güncellendi / tetiklendi" mesajları çok sık ve ortak kanalı dolduruyordu → `bot/run.mjs` artık bunları `TELEGRAM_CHAT_ID`'ye (sabah altın/BTC özetinin gittiği kişisel sohbet) gönderiyor; ortak sinyal kanalına (`TELEGRAM_SIGNAL_CHAT_ID`) gitmez. Variables değişmedi. Testler 660 / 662 geçti, 0 hata.

## 21.12.2026 (yerel oturum) — Elliott hocasının yöntemi ölçüldü: K2 geçmedi, K1 sonuçsuz
- Kullanıcı arkadaşının `elliott-hoca` skill'ini siteye taramaya eklemek istedi; önce ön kayıtlı ölçüm (`docs/arastirma/on-kayit-elliott-hoca.md`).
- 4. dalga 0,382 limiti: eğ −0,164R (n 317) / doğr +0,454R (n 217), hedge'li −0,113 / −0,059 → **geçmedi**. 5'li onaylı giriş: 0 işlem → **sonuçsuz**.
- Siteye bir şey eklenmedi; 0,618 × 1,272, 3. dalga, zigzag, flat, diyagonal presetleri zaten var. Ekleme biçimi kullanıcı kararı.

## 21.12.2026 (yerel oturum) — tarayıcıya "4. dalga 0,382 (testi geçmedi)" preseti
- **Kullanıcı kararı ("Etiketle ekle"):** K2 geçmediği halde ayrı tarama olarak eklendi; ad, açıklama ve sinyal notunda uyarı var. Kural değil,
  bakılacak yer. Diğer presetler, puanları, bot ve gölge kayıtlar değişmedi (test: `tests/wave4.test.js`).
- Kural `src/ew/wave4.js`'e taşındı, ölçüm de oradan okuyor; yeniden koşulan ölçüm birebir aynı. Tarayıcıda TP1 = 3'ün ucu, TP2 = −0,236
  (ölçümde tek hedef −0,236 idi; notta yazıyor). 4H dışı zaman dilimi ölçülmedi (notta yazıyor).
- Gerçek OKX verisiyle bakıldı (200 coin, 15m + 4H): 18 kurulum, konsol hatası yok. Testler 672 (670 geçti + 2 todo).

## 25.12.2026 (yerel oturum) — Fi: sunucu uygulaması ve anlık bildirim (1. adım)
- Kullanıcı kararı: tarayıcı kişisel sunucuya, ad **Fi**, simge φ (gece moru), bildirimler uygulama kapalıyken anlık. Yeni `sunucu/` (README "Fi").
- GitHub Actions botu, Telegram ve Variables **değişmedi**; bot 2. adımda taşınacak (ikisi aynı anda sinyal göndermesin).
- Bulgu: `trackPlan` kaydın eklendiği mumu atlıyor → 4H takip kaydı 4 saate kadar kördü (Telegram takibi dahil). Yalnız Fi sunucusu `ilkMum` alanıyla
  kapatır; bulut kaydı üzerinden gelen `ilkMum`'u sayfa ve Telegram takibi de kullanır. `ilkMum` yoksa davranış eskisi gibi.
- Bildirim sıklığı sayımı (son 5 gün, ilk 50 coin; yaklaşıyor + bölgede): 15m ≈ 30, 1H ≈ 8,6, 4H ≈ 1,2 / gün → varsayılan 1H + 4H. İzleme bildirimi, sinyal değil.
- Testler 681 (679 geçti, 2 todo).

## 25.12.2026 (yerel oturum, devam) — Fi Bybit verisine geçti
- Kullanıcı isteği: işlemleri Bybit'te. `src/data/bybit.js` (okx.js ile aynı arayüz); yalnız Fi sunucusu ve oradan açılan sayfa. Bot, Telegram, Pages, geçmiş ölçümler OKX.
- Karşılaştırma (1H, 1.099 ortak mum): kapanış farkı en çok BTC %0,03, DOGE %0,10, ATOM %0,33; boşluk yok. Evren Bybit cirosuna göre ilk 50 (yalnız kripto).
- Telegram takibi OKX'ten izlediği için Bybit'e özgü adlar (1000PEPE, SHIB1000…) orada izlenmez; Fi izler. Testler 682 (680 geçti, 2 todo).
- Yeni arayüz (Ferhat: Sahne yönü, takipte Dolan kart): `index.html` + `src/ui/sahne/`; eski ekran `klasik.html`. Denetçi ve kullanıcı ajanı turu yapıldı, bulgular düzeltildi.
- Veri kaybı düzeltildi (`watch.js` saveWatch): açık sayfanın görmediği, başka cihazdan eşitlenen kayıt "silindi" sayılıp her yerden siliniyordu. Artık yalnız sayfaya verilmiş kayıt silinebilir.
- Elle ekleme: "95.000" canlı fiyatla binlik olarak çözülür; girişi güncel fiyattan 5 kattan uzak kayıt reddedilir. Bildirim adresleri: kurulum → o kurulumun ayrıntısı, takip → Takip ekranı.

## 25.12.2026 (yerel oturum, akşam) — Fi: çizim katmanları, dolar riski, "Bugün"; bozulmuş Elliott sayımları taramadan çıktı
- **Çizim katmanları** (`src/ui/sahne/cizim.js`): ayrıntı grafiğinde her kanıt tek tek açılır, başta hepsi kapalı. Noktalar motorun bulduğu tepe ve
  dipler; metinde fiyatları yazar. Elliott'ta iç sayım (yarı eşikli ZigZag, `innerCount.js`; yalnız bilgi). **"Zigzag (5-3-5)" kalıbın adıdır, motor
  bacakların içini saymaz.** Takibe alınan kayıtta en çok 4 çizim saklanır (`w.cizim`).
- **Bozulmuş sayım** (`elliott.js` `brokenAt`, `dropBroken`): geçersizlik seviyesi aşılmış sayım listelenmez, puana girmez (kullanıcı kararı). Yalnız
  tarayıcı arayüzünde açık (`settings.js` `withEw`); bot, ajan ve ölçümler değişmedi. Seviyenin yönü kalıba göre değişir, sinyal yönünden okunmaz.
  60 coin × 3 dilimde 281 sayımın 18'i bozuktu; 50 coin × 2 dilimde 6 grafik etkilendi, 3'ünün puanı ya da yönü değişti. İsabete etkisi ölçülmedi.
- **Dolar riski** (`risk.js`, `boyut`): miktar aşağı yuvarlanır, Bybit adımı / en küçük emir / kademeye bölünme / komisyon uyarısı. Risk yalnız cihazda.
- **Bugün** (`bugun.js`): takip olayları ve kapananların R'si; `GET api/kurulumlar` artık `bildirilen` (24 saat) döndürür.
- Testler 706 (704 geçti, 2 todo).

## 25.12.2026 (yerel oturum, gece) — Fi başkasıyla paylaşılabiliyor: kişiye özel adres
- `phi kisi ekle|adres|yenile|kapat <ad>` (`sunucu/kisi.sh`): her kişiye ayrı gizli adres (`/k-…/`), ayrı servis (`fi@<ad>`), ayrı takip listesi, ayar ve
  bildirim anahtarı. **Kod ortaktır** (`/opt/fi/depo`): sayfalar herkese aynı anda gelir, `phi guncelle` bütün servisleri yeniden başlatır.
- `kisi.js` (her sayfanın ilk betiği): kişi adresinde yerel kayıtları ayrı adla tutar; iki adres aynı tarayıcıda açılırsa listeler karışmaz. Ana adres aynı.
- Üyelik / Supabase bilinçli olarak yok; tanınmayan kişilere açılırsa yeniden düşünülür.
- Testler 708 (706 geçti, 2 todo).

## 25.12.2026 (yerel oturum, gece 2) — Fi: kişinin kendi coin listesi de taranır
- Sebep: ATOM 4H kesişimi kurala uyuyordu ama hacimde ilk 50'nin dışındaydı, hiç taranmadı. Artık ilk 50 + `ayar.coinler` (en çok 40, kişi başına).
- `phi coinler [BTC ETH … | -]`: listeyi gösterir / değiştirir. Liste yalnız sunucuda durur, repoda değil. Kural ve bot değişmedi; yalnız kapsam.
- Testler 709 (707 geçti, 2 todo).

## 25.12.2026 (yerel oturum, gece 3) — Fi hocanın derslerine göre gözden geçirildi: Hoca kontrolü, log ölçek, −0,236
- **Hoca kontrolü** (`src/scan/hoca.js`, saf): kesişim kurulumunda 5 madde ✓ / ✗ / belli değil: yavaş geliş, itki 5 parça, düzeltmenin yapısı (zikzak / flat / W-X-Y), son bacak,
  üçüncü ölçü (iç −0,236, kanal, yatay seviye, hacim). Kartta "Hoca: x uyuyor, y uymuyor", ayrıntıda gerekçesi. Kart elenmez; hızlı gelen, yakınların sonuna iner. Kurulumda "Puan / 100" kalktı
  (yalnız fiyatın yakınlığını ölçüyordu).
- **Ölçü hocanın ayarına çekildi, yalnız Fi ve tarayıcı arayüzünde:** Fib log ölçekte, ikinci hedef −0,236 (`FI_KURAL`, `withEw`); biten ABC'de plan giriş 1,272, stop 0,886, hedef −0,236 (`hocaSeviye`, `meta.hocaPlan`).
  Bot, Telegram ve eski ölçümler doğrusal / 0,272 ile aynen kalır. Son 48 saatte 50 coinde kurulum sayısı doğrusal 16, log 22.
- **Ölçüm:** "yavaş gelirse al" geçmedi (`docs/arastirma/on-kayit-hoca-kontrol.md`); bu yüzden filtre değil, okuma yardımı.
- Sunucu, kurulum bölgede ilk görüldüğünde işaretleri `hoca-kayit.jsonl` dosyasına yazar (ileriye dönük ölçüm için).
- Kodlanmayan ders konuları: RSI çizgisi kırılması, üçgenin E'si, X'ten giriş, iki senaryo. Sayım kural seti ("Kurs") zaten bu derslerin föylerinden; kırılmaz kurallarla çelişki bulunmadı.
- Takibe alınamayan kurulum (stop > %5, stop ya da hedef 1 geçilmiş) Fi'de listelenmez ve bildirilmez (kullanıcı kararı). Telegram botu aynı kalır.
- Denetimden sonra: fiyat bölgeye taramalar arasında girerse Hoca sonucu canlı saate göre yenilenir (`hocaCanli`); takibe alınca o anki hâli kayıtla saklanır; Fi'nin bütün Fib'leri ve coin analizi aynı log ayarını kullanır.
- Testler 720 (718 geçti, 2 todo).

## 25.12.2026 (yerel oturum, gece 4) — Fi: RSI, X'ten giriş, üçgenin E'si, alt dilim sayımı, yeni paylaşım kartı
- **Ölçüm** (`docs/arastirma/on-kayit-ders-kurulumlari.md`): X'ten giriş, üçgenin E'si ve kesişimde RSI işareti → üçü de geçmedi. Kullanıcı isteğiyle Fi'de okuma / etiketli kart olarak var;
  bildirim, bot ve küme puanı yok, kartlar listenin sonunda.
- `src/scan/dersler.js` (saf): RSI uyumsuzluğu ve RSI trend çizgisi, X ve E kurulumları. Ayrıntı grafiğinin altında RSI paneli (`rsi.js`, `grafik.js`).
- `src/scan/altdilim.js` (saf): dalganın içi alt dilimde sayılır (4H → 1H, 15m · 1H → 15m, 5m · 15m → 5m, 1m). Eşik bacağın boyuna göre taranır, en geniş aralıkta değişmeyen parça sayısı alınır;
  net değilse öyle yazar. Yalnız kurulumu olan satır için mum çekilir. Tara ayrıntısındaki Elliott çizimleri de aynı sayımı kullanır. Ölçülmedi.
- Paylaşım kartı Fi görünümünde (`src/ui/sahne/kart.js`): ekrandaki grafik + çizim + RSI + seviyeler, önce önizleme. Klasik görünüm eski kartı kullanır.
- Üç bağımsız denetimden sonra: 5'li sayımı 2. ve 4. dalga farklı boydayken de bulur; RSI paneli Tara'nın uyumsuzluk sinyaliyle aynı şeyi söyler ve fiyatta da çizer; stopu görmüş X / E kartı düşer; alt dilim isteği
  bildirimi en çok 5 sn, turu en çok 25 sn bekletir; ters yönlü sonuç ayrıntıda yazar; `hoca-kayit.jsonl` satırında `tanim: 2` ve `alt` alanı.
- Testler 733 (731 geçti, 2 todo).
- Kullanıcı kararı (25.12): 5m kurulum için taranmaz; yalnız 15m kurulumun dalgalarını saymakta kullanılır. Alt dilimde net çıkmayan bacak artık kaba sayıma dönmez, "net sayılamadı" yazar.

## 26.12.2026 — Fi: kart anlattığını doğru anlatsın (teknik analist denetimi)
Bağımsız teknik analist 14 grafiği kör okudu: 6 aynı, 5 tartışmalı, 2 analist kaçırdı, 1 sistem yanlış (LINK 4H, üçgen yerine flat). Kullanıcı onayıyla **yalnız gösterim** düzeltmeleri yapıldı; giriş kuralı, ölçülmüş `hocaKontrol` tanımı ve bot aynı (63.000 pencerede eskisiyle birebir).
- **Tazelik:** kurulumda `degme { t, n }` (girişe ilk değen mum). 3+ mum önceyse "Taze değil, ilk değme …" yazar, kart kendi grubunun arkasına iner. Stopu görmüş kesişim listeden düşer (X ve üçgende zaten öyleydi).
- **Dar stop:** %1'den yakın stop kartta, ayrıntıda, bildirimde ve paylaşım kartında uyarılır. Kesişimde süzülmez.
- **Birleştirme (`kurulumSirala`, `es`):** aynı dönüş noktalarından çıkan kartlar tek kart; kesişim X'in, büyük dilim küçüğün önünde. Aynı yapının iki dilimi bir kez bildirilir (`tekBildirim`). Aynı coinin ters yönlü kartı söylenir.
- **Büyük itki (`buyukItki`):** ZigZag'ın bir üst derecesinde aynı uçta biten ve itkinin en az 1,25 katı olan bacak. Küçüğe göre yavaş, büyüğe göre değilse madde "Tartışmalı", uyan sayılmaz; kartta "Yavaş geliş?". AVAX 1H örneği (1,07 kat) eşiğin altında kalır, düz "Yavaş geliş" der.
- **RSI:** fiyat bölgeye gelmeden uyum "Şimdilik", sayılmaz.
- **Kayıt:** `hoca-kayit.jsonl` `tanim: 3`; `n` ve `madde.yavas` eski anlamda, yeni alanlar `yavasB`, `buyukOran`, `buyukSaat`, `degme`.
- Kontrol listesinde fiyat girişi geçtiyse "bölge bekleniyor" denmez.
- (Aşağıdaki kayıtta ölçüldü.) "Yavaş geliş"in büyük itkiye göre tanımı. 25.12 ölçümü son ZigZag bacağını itki saydı; ders bütün 5'li hareketi sayar, o sonuç dersi tam sınamadı. Ön kayıt yazılmadan koşulmaz; aynı 36 ay çok kez görüldüğü için geçse de yalnız aday olur.
- Testler 744 (742 geçti, 2 todo). Üç bağımsız ajan denetledi (ekran, kullanıcı, teknik mantık); engelleyiciler düzeltildi ve yeniden sınandı.

## 26.12.2026 (2) — Ölçüm: "yavaş gelirse al" büyük itkiye göre, 0,886 kuralı
- Ön kayıt `docs/arastirma/on-kayit-yavas-buyuk.md` (koşudan önce commit edildi). Yeni veri: Bybit 2021–2023, 122 coin (`backtest/lab/eski-veri.mjs`, önbellek repoda değil). Koşu 8 süreçle 3 sn.
- **Geçmedi:** yavaş − hızlı −0,058R. **0,886'dan dönen B:** %64–65, uzaklığın verdiği orandan farksız. Canlıya kural konmadı; kartlarda okuma notu olarak kalır.
- Fi'de görülen eksik (A'nın kuralı bozuk 5 parçası flat sayılmıyordu) aşağıdaki kayıtta giderildi.
- Testler 747 (745 geçti, 2 todo).

## 26.12.2026 (3) — Fi: flat okuması (kullanıcı onayladı: "Evet kesinlikle")
Yalnız okuma; giriş kuralı, bot, sıralama ve ölçülmüş `hocaKontrol` tanımı (alt dilim sayımı verilmeden) aynı: 2.035 geçmiş kurulumda fark 0.
- **A'nın kuralı bozuk 5 parçası** (alt dilimde): 3. parça en kısaysa itki sayılmaz, 3'lü okunur (B ≥ %70 flat olabilir, altı W-X-Y). Yalnız 4. parça 1'in alanına giriyorsa madde "Net değil":
  kama ölçüsü (4, 0→3'ün 0,382–0,5'inden döner) tutuyor mu yazar; B ≥ %78,6 flat daha olası, %70–78,6 flat mı zikzak mı, altı zikzak mı W-X-Y mi. A net sayılamadı ve B derinse "A 3'lüyse flat olur".
- **`flat`** (`flatYerleri`): C'nin yerleri A'nın 1 / 1,272 / 1,38 katı. **`sinir`**: 1,618; geçilirse `cDegil` → yapı uymuyor, son bacağın parça sayısı hüküm vermez, `asti`. Ekran canlı fiyata ve B'den sonraki mum uçlarına bakar (`sinirGecti`).
- **Ayrıntıda "Flat olabilir" bölümü**; ölçüm cümlesi `yavas-buyuk.json` oranlarıyla. Paylaşım kartının alt başlığında yalnız A'nın 3'lü olduğu belliyse "· flat olabilir".
- **Takip:** giriş beklenirken Hoca kontrolü listedeki güncel kurulumdan (`guncelKurulum`), girince eklendiği andaki okuma.
- **Kayıt:** `hoca-kayit.jsonl` `tanim: 4`; `n` ve `madde.*` eski anlamda (`eski`), `yapi` ve `flat` yeni okuma.
- İki bağımsız denetim (ekran, dalga mantığı; ikişer tur). Dalga denetçisi 20 bacağı kör okudu, 16'sında aynı kanıda.
- **Bulunan, dokunulmayan hata:** `src/core/zigzag.js` dönüşü geç onaylayınca (ATR küçülürken) onay mumundan arama başlatıyor, aradaki daha uç mumu atlıyor; A gerçek uç olmuyor. 60 coin 2021–2023 4H'de 3.094 kurulumun 67'si (%2,2). Botun çekirdeği: düzeltme kuralı değiştirir, kullanıcı kararı ve ölçüm ister.
- Testler 753 (751 geçti, 2 todo).

## 26.12.2026 (4) — ZigZag geç onay düzeltmesi ölçüldü (kullanıcı: "Evet, ölçümü yap")
- `zigzagUcDuzelt` (`src/core/zigzag.js`) eklendi, **varsayılan kapalı**: bot, Fi ve eski ölçümler aynı. Ön kayıt `docs/arastirma/on-kayit-zigzag-uc.md`, betik `backtest/lab/zigzag-uc.mjs`.
- **Sonuç:** Fi kartları fark −0,007R [−0,014; −0,0004] → zararlı (çok küçük); bot 4H fark −0,005R [−0,018; +0,007] → zararsız. Öneri: açma. Karar kullanıcıda, canlıda değişiklik yok.
- Betik hükmü önce yuvarlanmış uçla verip "zararsız" yazdı; düzeltildi, test eklendi. `farkAraligi` isteğe bağlı `basamak` aldı (varsayılan 3, eski sonuçlar aynı). `sweep.mjs --dump`: `--variants` satırlarının işlem dökümü.
- Testler 757 (755 geçti, 2 todo).

## 26.12.2026 (5) — Fi: C'yi geçen üçgen kart olmaz (kullanıcı: "Evet, Fi'de düzelt ve ikimize de yükle")
- Ders 5: E, C'yi geçemez. Eskiden yalnız stop'a (C'nin 0,2 ATR ötesi) bakılıyordu; LINK 4H bu yüzden bozukken plan gösterdi.
- `dersAdaylari` (yalnız Fi kullanır): D'den sonra C'nin ötesini gören üçgen elenir. C'ye tam değmek bozmaz. Ölçülmüş `ucgenSinyali` ve bot aynı.
- Canlı: `yer()` → `bozuk` ("Üçgen bozuldu"); kart listeden düşer, takibe alınamaz, fiyat dönse de sonraki taramaya kadar öyle kalır. Takip kayıtları, X ve Fib kartları değişmedi.
- O anki piyasada (60 coin × 3 dilim) 6 karttan yalnız LINK 4H düştü. Bağımsız ekran denetimi: yüklenebilir. Testler 758 (756 geçti, 2 todo).

## 26.12.2026 (6) — Fi: TradingView yerine OpenMarket (kullanıcı isteği)
- Kurulum ayrıntısında üç nokta: "OpenMarket'te aç" (coin ve dilim hazır bağlantı) ve "OpenMarket'e çizdir". Yeni saf modül `src/ui/sahne/omarket.js`.
- Çizdir: kartın katmanı ve planı `chart_drawing_add` satırlarına çevrilir, hazır metin `claude.ai/new?q=` ile açılır ya da kopyalanır. Metni kişi gönderir; Claude onun kendi OpenMarket bağlantısıyla çizer. Fi hiçbir hesaba bağlanmaz, anahtar tutmaz.
- OpenMarket'te denendi: `Path` tam 4 nokta ister; 1,272 seviyesi varsayılanda kapalı, `style.fibLevels` ile açılır. OpenMarket Fib'i doğrusal, Fi log hesaplar; çizgi girişten biraz kayabilir, giriş kutusu esastır.
- Eski arayüz (`app.js`) ve bot mesajındaki TradingView bağlantıları değişmedi. Bağımsız denetim: yüklenebilir. Testler 760 (758 geçti, 2 todo).

## 26.12.2026 (7) — Takip: 4H'de bekleme süresi 72 saat (kullanıcı kararı: "4H kartlarda süreyi 72 saate çıkar")
- `beklemeSaati` (`src/watch/watch.js`): 4H 72, öteki dilimler 24 saat. Yeni kayda yazılır; açık ve bekleyen eski 4H kayıtlar da 72'ye geçer. Elle yazılan süre geçerli kalır.
- Yalnız takip listesi (kâğıt izleme). Canlı botun `PLAN_DEFAULTS.expireHours` = 24 değişmedi. Fi kartlarında ayrıca ölçülmedi; bot planlarında 11.11 ölçümü 24 → 72'nin sonucu değiştirmediğini gösterdi.
- Testler 761 (759 geçti, 2 todo).

## 26.12.2026 (8) — Tara: üçgenin yönü ve hedef 1 düzeltildi, yalnız arayüz (kullanıcı: "Evet, başla")
- Tara incelemesi (teknik analiz ajanı): puan kazancı ayırt etmiyor (`docs/backtest/results.json`: 70–79 −0,041R), "WXY X'de" −0,099R. Yeni Tara ekranı taslakta, kullanıcı seçecek.
- **Üçgen:** `nextDirection` tamamlanmamış üçgende yönü ters veriyordu. `ucgenYon` seçeneğiyle düzeltildi; yalnız arayüz açar (`settings.js`, `scan/coin.js`). **Botta eski yön duruyor**, değiştirmeden önce ölçülmeli.
- **Hedef 1:** `minRR: 0` yüzünden hep 1,5R'ydi. `hedefYapi`: 1R–3R arasındaki ilk küme hedefi ya da kırılmamış tepe/dip, yoksa 1,5R. 1R'den yakın kırılmamış uç `plan.onde` ile taşınır, ayrıntıda ve paylaşım kartında uyarı olur. Arayüzün ortak plan ayarı `src/scan/gevsek.js`.
- Bot aynı: 100 satırda (50 coin × 1H, 4H) puan, sinyal ve planlar eski kodla birebir. Kurulum kartları aynı. Testler 763 (761 geçti, 2 todo).

## 26.12.2026 (9) — Tara: yakınlık listesi ve coin sayfası (kullanıcı: "Evet, C ve B ile yap")
- Liste coin başına tek sıra; cetvelde biter / beklenen yer / fiyat. Sıra beklenen yere yakınlığa göre, puan sıralamaya girmez. Canlı fiyatta sıra ve dilim sabit, sayılar yerinde yenilenir. Puana göre sıralama kutusu kalktı (klasik görünümde duruyor).
- Okuma sırası (`src/ui/sahne/okuma.js`): kurulum kartı (puan ters yönde olsa da kartın yönü) → hocanın yapısı (`src/scan/yapi.js`: 3. dalga bölgesi, biten ABC, üç nokta) → plan. Yapı, seçilen hazır aramadan bağımsız okunur.
- "Hocanın yapısı var" şartı: kart, biten ABC ya da en az 2 maddesi uyan ve uyanı uymayandan çok 3. dalga; stop en çok %5, fiyat en çok %10 uzakta. **Gösterim eşikleri, ölçülmedi**; puana, bildirime ve bota girmez.
- Dar stopta grafikteki stop yazısı girişin öteki yanına geçiyordu, düzeldi (bütün Fi grafikleri).

## 27.12.2026 — Fi'ye "Dönüş teyidi" satırı (kullanıcı: "Olur")

- **Ne:** `src/scan/donus.js`. Fiyat bölgeye değdikten sonra uçtan ilk 5 parçalı dönüş geldi mi, geri çekilmesi nerede (Ders 7). Kartta, ayrıntıda, girilmiş açık takip kaydında ve Tara'nın coin sayfasında görünür. Kapanmış alt dilim mumlarıyla sayılır; canlı fiyat hâli ilerletir.
- **Yalnız gösterim:** puan, "Hoca: n uyuyor", sıralama, bildirim, takip ve `hoca-kayit.jsonl` değişmedi. Bot kullanmaz.
- **Ölçülmedi.** Akraba K1 ölçümünde 329 değmede işlem oluşmamıştı; ekranda da yazıyor. Görünme sıklığı (kazanç değil): bölgeye değen 24 kartın 5'inde kart listedeyken, 9'unda izlenseydi 5'li geldi.

## 27.12.2026 (2) — "Stopu uzak" satırı (kullanıcı: "Onay çıkınca ikimize de yükle")

- **Neden:** VVV 1H kesişimi bulunmuş ama stop %5,25 uzakta olduğu için (sınır %5, 25.12 kararı) iz bırakmadan gizlenmişti.
- **Ne:** Kurulum ekranının en altında, varsa tek satır; dokununca liste, oradan ayrıntı. Yalnız 0,618×1,272 kesişimleri; tek engeli stop uzaklığı olanlar (`setups.js` `uzakStoplar`, `engel` alanı). Sunucu ayrı listede verir (`api/kurulumlar` → `uzakStop`).
- **Yalnız bilgi:** kart olmaz, takibe alınmaz, bildirilmez, `hoca-kayit.jsonl`'ye girmez. %5 sınırı değişmedi. Bot kullanmaz.
- 240 satırda (80 coin × 15m, 1H, 4H) 15 kartın tamamı eski kodla birebir. Aynı anda gizli kalan 2 kurulum vardı. Test: `tests/uzakstop.test.js`.

## 27.12.2026 (3) — "Stopu uzak"a X'ten giriş ve üçgenin E'si de eklendi (kullanıcı isteği)

- `dersKurulumlari(…, uzak)`: tek engeli stop uzaklığı olanlar; ölçümdeki süzgeç (hedef 1 en az 1,7R) aynı. Listede tür adı yazar. Kartı olan yapının aynısı (`ayniYapi`) listede tekrarlanmaz.
- 300 satırda 17 kart eski kodla birebir; listeye 6 kurulum girdi (3 kesişim, 2 X, 1 üçgen).

## 27.12.2026 (4) — Yoldaki kanal çizgisi ölçüldü, geçmedi (kullanıcı: "Evet")

- **Neden:** arkadaşın ATOM 4H çiziminde büyük alçalan kanalın üst çizgisi girişle hedef arasındaydı; hedefi zorlaştırıyor mu diye soruldu.
- **Sonuç:** fark −0,046R (%95 −0,209 … +0,126) → geçmedi; uyarı satırı konmaz. Ayrıntı `docs/arastirma/on-kayit-kanal-yolda.md`. Kanal tanımı `src/scan/kanal.js`, ölçüm `backtest/lab/kanal-yolda.mjs`, test `tests/kanal.test.js`.
- **Açık:** Fi ayrıntısına "Kanallar" çizimi (yalnız gösterim) için maket hazır, kullanıcının seçimi bekleniyor. Canlıda değişiklik yok.

## 28.12.2026 — Fi'ye "Kanallar" çizimi (kullanıcı maketten A'yı seçti)

- **Ne:** kart ayrıntısı, açık takip kaydı ve Tara sonucunda "Nasıl çizildi?" bölümünde düğme. Büyük kanal (`src/scan/kanal.js`, ölçülen tanım) kalın ve ortası kesikli; düzeltmenin küçük kanalı ince, yalnız fiyat içindeyse (0,5 ATR payla). Kapalı başlar. Kod: `cizim.js` `kanalKatmani`, `kanalYeri`.
- **Yalnız çizim:** ölçümü geçmedi (27.12 (4)); ekranda, paylaşım kartında ve OpenMarket metninde yazar. Puana, karta, takip kaydına, bildirime ve bota girmez.
- Tarama kodu değişmedi. Test: `tests/kanal.test.js`.

## 28.12.2026 (2) — Ölçüm: stop kanalın ya da itki başının arkasına (geçmedi) + Fi takibinde sahte "erken kâr" bulundu
- **Ölçüm:** `backtest/lab/kanal-stop.mjs`, ön kayıt `docs/arastirma/on-kayit-kanal-stop.md`. Kanal −0,042R, itki başı +0,020R; ikisi de geçmedi. Stop kuralı değişmedi.
- **Bulunan hata:** Fi takibi (`src/watch/watch.js` → `trackPlan`) alt zaman dilimi mumu vermiyor. Dolum mumunun dolumdan ÖNCEKİ tepesi erken hedefi geçmişse kayıt sahte
  "erken" → "be" oluyor. 1 dakikalık Bybit mumlarıyla bakılan 14 "erken" kayıttan 4'ü (ATOM 4H, SAHARA 1H, TAO 1H, HYPE 1H) yanlış; BTC 4H'de olay gerçekleşmeden yazılmış. ATOM ve SAHARA gerçekte stop.
- Botun kendi yolu `opts.lower` ile sırayı biliyor; etkilenen yalnız Fi. Düzeltildi, aşağıda (3).

## 28.12.2026 (3) — Fi takibi: sahte "erken hedef" düzeltildi (kullanıcı: "Evet, düzelt ve ikimize de yükle")
- `src/watch/dolum.js`: girişin dolduğu mumda hedefe de değilmişse mum, dakikalık mumlara açılır (eskiyse 5m / 15m); hedef ve stop yalnız dolumdan sonra sayılır. Dakikalık mum alınamazsa o tur karar
  verilmez. Sunucu, yeni arayüz ve klasik ekran aynı yolu kullanır (`dolumMumlari`). Kayıtta `sira: 1` (sıraya bakıldı), `dolumTam` (o mum kesinleşti).
- Açık eski sahte kayıt kendiliğinden baştan hesaplanır (`sahteErken`); kapananlar için tek seferlik `sunucu/onar-erken.mjs` (yedekli; servis dururken `--yaz`).
- Bot değişmedi (`trackPlan` aynı). Telegram takip yolu dakikalık mum istemez: dolum mumunda hedefi yalnız kapanışla sayar (temkinli).
- Kontrol: 8 şüpheli kayıt ayrı bir betiğin 1 dakikalık okumasıyla aynı sonucu verdi. Test: `tests/dolum.test.js`.

## 31.12.2026 — Fi: süre sayacı ve bildirimi, iç içe sayımlar, kanal ve RSI çizgisi sadeleşti (kullanıcı istedi)
- **Süre kuralı görünür:** kart, ayrıntı ve takip satırında "Düzeltme 1,4 / 3,5 gün · 2,1 gün kaldı". Takipteyken dolunca kayıt başına bir bildirim; bekleyen girişin süresi yetmiyorsa yalnız o kayıtta uzar.
  Saklı noktası olan eski açık kayıtlar da tamamlanır. X ve üçgende kural yok. Bildirim kapalıysa ekran söyler (`D.bildirim`). Kod: `src/scan/sure.js`, `sunucu/sure.mjs`, `src/ui/sahne/sure.js`.
- **İç içe sayımlar:** `src/scan/icice.js`. Son 10 günde (58 coin, 3 saatlik adım) 9 eşleşme: 5 teyit, 4 aynı bölge. Aynı itkinin iki dilimde görünmesi bağ sayılmaz. İşe yaradığı ölçülmedi.
- **Kanal** yalnız belirginse: iki çizgi arasında sırayla en az 4 (büyükte 5) dönüş, en az 20 mum, canlı fiyat içeride. Aynı 10 günde 315 kurulumun %73'ünden %21'ine indi. Ölçülen `tersKanal` tanımı değişmedi.
- **RSI çizgisi** yalnız son 20 mumda kırılmış ve geri dönmemişse ya da RSI'a en çok 10 puan uzaksa. Kurulumlarda %38 → %15. Hoca maddesinin hesabı değişmedi.
- Hepsi yalnız gösterim ve hatırlatma: puana, süzgece ve bota girmez. Test: `tests/sure.test.js`, `tests/icice.test.js`, `tests/kanal.test.js`, `tests/dersler.test.js`.

## 01.01.2027 — Ölçüm: stop son tepenin biraz altına (kullanıcı sordu, geçmedi ama zararsız)
- Aynı dolar riskiyle fark ≈ 0 (2021–2023 +0,010R, 2024–2026 +0,013R; iki aralık da sıfırı içeriyor). Stop olanların %7'si kurtuluyor. Ayrıntı `docs/arastirma/on-kayit-tepe-stop.md`. Test `tests/tepe-stop.test.js`.
- Fi'nin stopu değişmedi. **Açık (kullanıcı kararı):** Fi'de ikinci stop seçeneği, adet kendiliğinden küçülür.

## 02.01.2027 — Fi: stop yeri seçeneği ve 4. dalga okuması (kullanıcı istedi)
- **Stop yeri:** Fib kartında "Fi'nin stopu" (varsayılan) ya da "Son tepenin altı" / "Son dibin üstü" (P0 − 0,1 ATR, `src/scan/tepestop.js`). Adet, R, kaldıraç sınırı, paylaşım ve takip kaydı (`stopYeri`) ona uyar.
  Kartın ömrü hep Fi'nin stopuna bağlı. Takipteki işlemin stopu değişmez.
- **4. dalga kartı** (`tur: 'd4'`, `src/scan/dalga4.js`): 2→3'ün 0,382'si; bildirimsiz, listenin en sonunda. Fib kartında "4. dalga da olabilir" notu (`k.d4`). Son 10 günde 1H + 4H'de günde yaklaşık 5 yeni yapı.
  Kör okumada kartların %72'si makul; yaklaşık üçte birinde 0 hareketin başı olmayabilir, kart bunu "Tartışmalı" diye yazar.
- **Ölçüm geçmedi:** `docs/arastirma/on-kayit-dalga4-yavas.md` (yavaş gelenler 2021–2023 +0,04R, 2024–2026 −0,30R; "4. dalga" demek dönüşün yerini ayırmıyor). Bu yüzden yalnız gösterim.
- Test: `tests/dalga4.test.js`, `tests/stop-yeri.test.js`, `tests/dalga4-yavas.test.js`.

## 02.01.2027 (2) — Ölçüm: 0,618 × −0,236 kesişimi (kullanıcı sordu, geçmedi)
- Ders 1'in çakışması 9.322 işlemde iki dönemde de eksi; kart olmaz. Ayrıntı `docs/arastirma/on-kayit-kesisim-236.md`.
- Hoca kontrolündeki "Üçüncü ölçü" −0,236'yı artık ilk bacaktan (P1→A) hesaplar ve yerini yazar; ✓ sayımı değişmez.

## 02.01.2027 (3) — Fi: iğne farkı uyarısı (kullanıcı istedi)
- WLD 15m'de 3'ün dibi Bybit 0,2063, Binance 0,2098: giriş 0,2183 yerine 0,2206. Kart artık farkı söyler. 58 coinde bakılan 101 kartın 6'sında fark vardı. Ölçülmedi, yalnız uyarı. Kod `src/scan/igne.js`, `sunucu/igne.mjs`.
