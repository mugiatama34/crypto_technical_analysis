# Kripto TA Tarayıcı

OKX USDT perp piyasalarını (hacme göre ilk 50/100/200 ya da elle liste) birden çok zaman diliminde
(1m, 5m, 15m, 1H, 4H, 1D) tarayıp teknik analiz yapılarını otomatik bulan, aynı fiyat bölgesinde üst üste
gelen yapıları **confluence puanı** ile sıralayan statik bir web sayfası. Kurulum yok, build yok, sunucu yok:
tarayıcı veriyi doğrudan OKX public API'sinden çeker.

**Canlı sayfa:** `https://mugiatama34.github.io/crypto_technical_analysis/` (GitHub Pages — aşağıdaki adımla açılır)

> Yatırım tavsiyesi değildir. Otomatik yapı tespiti hatalı olabilir; grafiği kendin kontrol et.

## Fi (telefon uygulaması ve anlık bildirim)
Aynı sayfa kişisel sunucudan **Fi** adıyla ana ekran uygulaması olarak da açılır (`sunucu/kur.sh`; gizli adres, emir ve borsa anahtarı yok).
**Veri Bybit'ten gelir** (`src/data/bybit.js`; kullanıcı orada işlem yapıyor): sunucu servisi ve sunucudan açılan sayfa; coin adı ve fiyat Bybit ekranındaki gibi (1000PEPE), hisse / emtia sözleşmeleri dışarıda. GitHub Pages, bot ve ölçümler OKX'te kalır (`okx.js` `setKaynak`).
**Arayüz:** `index.html` + `src/ui/sahne/` (telefon öncelikli: Kurulum, Takip, Tara, Diğer); eski ekran `klasik.html` (aynı yerel kayıtlar). Açılış listesi `GET api/kurulumlar` → `src/scan/setups.js` (bildirimle aynı kural; sunucu yoksa sayfa kendisi tarar). Stopu %5'ten uzak kurulum görünür ama takibe alınamaz (`engel`; plan sınırı `maxRiskPct`).
`sunucu/servis.mjs` fiyatı WebSocket ile canlı dinler ve Web Push gönderir: (1) ★ takip listesi (botun `stepDoc` / `trackPlan` kuralı;
kaydın eklendiği mumun kalanı `ilkMum` ile dakikalık veriden kurulur), (2) yeni Fib kesişimleri (`bot/fibalert.js` kuralı, ilk 50 coin, vars. 1H + 4H,
15 dakikada bir tarama; fiyat bölgeye girince canlı). Saf mantık `sunucu/cekirdek.mjs`, bildirim şifrelemesi `sunucu/push.mjs`, sayfa tarafı
`src/ui/fi.js` + `src/sync/server.js` + `sw.js`; test `tests/sunucu.test.js`. GitHub Pages'te `api/` olmadığından bu bölüm görünmez.
**Süre kuralı** (`src/scan/sure.js`, `sunucu/sure.mjs`, `src/ui/sahne/sure.js`): hocanın "düzeltme en az itki kadar sürmeli" kuralı kartta, ayrıntıda ve takip satırında sayaçtır
(dolma anı = P1 + itki süresi; tanım `hoca.js` ile aynı; X ve üçgende yok, 4. dalgada itki yerine 3. dalga). Takip kaydı `sure` alanını taşır; bekleyen giriş süre dolmadan bitecekse yalnız o kayıtta
`expireHours` uzar. Süre takipteyken dolunca kayıt başına bir bildirim gider (defter taşı `sure`; kapalı kayıtta, itki ucu aşıldıysa ya da 12 saatten eskiyse gitmez).
Fiyat erken gelip süre sonra dolduysa tek cümle yazar ("Süre sonradan doldu, fiyat erken gelmişti"), çubuk yeşil olmaz. Yalnız gösterim ve hatırlatma: puana, bota, süzgece girmez. Test `tests/sure.test.js`.
**İç içe sayımlar** (`src/scan/icice.js`, gösterim `src/ui/sahne/icice.js`): aynı coin ve yönde büyük kurulumu tamamlayan küçük dilim kurulumu kartta rozet (`4H › 15m`), ayrıntıda bölüm ve kapalı başlayan çizim katmanıdır. İki bağ: `teyit` (küçüğün başı büyüğün son dönüşünden sonra ve girişine en çok 1 büyük-ATR uzakta) ve `bolge` (girişler arası en çok 0,5 büyük-ATR). Açık olmayan dilimler (1D, 15m) yalnız kartı olan coinlerde, yalnız bağ için taranır; listeye, bildirime ve hoca kaydına girmez. 15m mumu dalga içi sayımdan alınır, 1D saatte bir çekilir. Ölçülmedi: puana, sıraya, süzgece ve bota girmez. Test: `tests/icice.test.js`.
**Stop yeri** (`src/scan/tepestop.js`, `src/ui/sahne/stopyeri.js`): Fib kesişimi kartının ayrıntısında stop "Fi'nin stopu" (varsayılan) ya da "Son tepenin altı" / long'da "Son dibin üstü" seçilir: itkinin başı, 0,1 ATR girişe doğru. Her düğmede fiyat, uzaklık ve hedef 1'in R'si yazar; açıklama (`stopNot`) miktar yukarıda kalsın diye dolar riskinin altındadır. Girişten %5'ten uzaksa (neden yazar), Fi'nin stopundan yakınsa, X'te ve üçgende seçenek yok; o kartta Fi'nin stopu kalır. Seçim bu cihazda saklanır (`stopYeri`, `cta-settings-v1`), bütün Fib kartlarında R, miktar, kaldıraç sınırı, grafik, paylaşım, OpenMarket ve takibe almada geçerlidir (`stopSec`: `v.ham` seçili stoplu kurulumdur). Kartın ömrü hep Fi'nin stopuna bağlıdır: fiyat iki stopun arasındaysa kart iki seçimde de biter ("Fi'nin stopu geçildi"), takipteki kayıt ise kendi dondurulmuş stopuyla sürer. Kayıt `stopYeri: 'fi' | 'tepe'` taşır (eski kayıtta yok); kayıttaki stop seçilenden farklıysa kartta ve ayrıntıda "Takipteki stop …" yazar (`takipStop`), takip listesinde bekleyen satır giriş ve stopu gösterir. Bildirim metni, bot, puan ve Tara ayrıntısının planı değişmez. Ölçüm: `docs/arastirma/on-kayit-tepe-stop.md` (1H + 4H'te iki yerleşim ayırt edilemedi, 15m ölçülmedi). Açık duran kart ve ayrıntı yeni taramada yenilenir (ATR değişince stop, %5 aşılınca seçenek değişir); Tara listesinde "biter" hep Fi'nin stopudur. Test: `tests/stop-yeri.test.js`.
**4. dalga** (`src/scan/dalga4.js`, gösterim `src/ui/sahne/dalga4.js`): (1) Yeni kart türü `tur: 'd4'`: onaylı 0-1-2-3'ten sonra giriş 2→3'ün 0,382'si, stop 0,5'inin 0,2 ATR ötesi, hedefler 3'ün ucu ve −0,236 (log). Şekil şartları `src/ew/wave4.js`'ten gelir; bekleme 20 mum yerine 3 × (2→3), en çok 200 mum.
Listenin en sonunda durur: X'ten, üçgenden ve uzak kartlardan da sonra (`grupla` → `son`); bildirilmez, puana ve bota girmez. Stop %0,6'ya kadar yakın olabilir, %1'in altında uyarı yazar. Aynı yapının iki dilimdeki kartı tektir. Fib dışı kartların başlığında tür yazar (`turAdi`). Aynı yönde 3'ten çok 4. dalga kartı varsa ayrıntı uyarır. (2) Fib kartında not ve kapalı çizim katmanı (`k.d4`): itki, önündeki dönüşlerle ya da içiyle (önce kartın kendi diliminde, sonra alt dilimde) 0-1-2-3'e uyuyorsa "4. dalga da olabilir" (içteki sayım itkinin başından başlamalı, tolerans `HOCA.tolAtr`). Not izlenecek fiyatları da yazar; takibe alınca kayda geçer (`w.d4`) ve giriş beklenirken kaydın ayrıntısında da görünür. Sayım ZigZag dönüşlerindendir; 0 bazen süren bir trendin ortasına düşer, o zaman "3" 5. dalga da olabilir. `oncekiUc`: 0'ın önünde, 1'in ucu aşılmadan, `HOCA.tolAtr` × ATR'den daha uç bir dönüş varsa söylenir ve "3. dalganın boyu" maddesi "Tartışmalı" olur; yalnız gösterim, eleme değil. Çizim bu yüzden 0'ın soluna 0→3 süresi kadar mum açar.
Ölçüldü, geçmedi (21.12.2026 ve yavaş geliş şartıyla 01.01.2027: `docs/arastirma/on-kayit-dalga4-yavas.md`; "4. dalga" demek dönüşün yerini de ayırmadı). Ekrandaki ölçüm cümlesi `src/ui/sahne/ayrinti.js` `OLCUM.d4`. Test `tests/dalga4.test.js`.
**İğne farkı** (`src/scan/igne.js`, `sunucu/igne.mjs`): sunucu yeni kartın dönüş noktalarını Binance vadeli mumlarıyla karşılaştırır. Bir nokta 0,5 ATR'den çok ayrılıyorsa kart, ayrıntı, bildirim ve takip ayrıntısı söyler; Fib ve 4. dalgada Binance'e göre giriş de yazar. Yalnız uyarı: giriş, puan ve bot değişmez. Sunucusuz sayfada yok. Test `tests/igne.test.js`.
Sunucu komutları: `phi durum | dene | gunluk | guncelle | adres` (sayfalar 5 dakikada bir kendiliğinden tazelenir; servis kodu `phi guncelle` ile).

## Devam etmek için (yeni sohbet)
Yeni bir Claude Code oturumunda "devam edelim" demek yeter: kökteki `CLAUDE.md` proje belleğidir (otomatik okunur) ve
`docs/DURUM.md` tarihli durum günlüğüdür (bulgular, canlı ayarlar, açık işler, sıradaki adım). Oturum sonunda DURUM.md
güncellenir. Eğitim notları: `docs/egitim/` (SMC / price action, arkadaşın yöntemi, örnekler, ölçüm, rutin); aynı içeriğin
sekmeli, bol grafikli hali `egitim.html` (8 sekme: SVG mum çizimleri, XRP kurulumu adım adım oynatıcı, pozisyon ve
beklenti hesaplayıcı, risk/şans simülasyonları, 9 soruluk grafikli alıştırma; harici bağımlılık yok, yalnız Google Fonts).
Pratik: `pratik.html` BTC/ETH gerçek grafiklerinde adım adım işaretleme (Temiz/İşaretli, cevap anahtarı). Veri
`pratik.yml` (her sabah 06:20 UTC + elle) → `bot/practice/snapshot.mjs` → `docs/pratik/candles.json` (elle tetiklerken `extra=ARB,SOL` → `docs/pratik/extra/<COIN>.json`, 1H 720 mum); sayfa
`python3 bot/practice/build_page.py` ile şablondan (`bot/practice/pratik_template.html`) üretilir.
**Fib kesişimi izleme uyarısı** (`bot/fibalert.js`, Variables `FIB_ALERT=1`): botun taradığı 15m/1H/4H mumlarında
0,618 × 1,272 kesişimi (birden çok ZigZag eşiği, `clusterKs` [2,3,4]) oluşunca "yeni" (bölgeye ≤ 4 ATR) ve fiyat bölgeye
gelince "bölgede" mesajı; itki başına en fazla iki, tur başına tek özet mesaj, hacme göre ilk `FIB_ALERT_TOP` (30) coin,
`FIB_ALERT_TFS` (15m,1H,4H), `FIB_ALERT_MAX` (6). İşlem sinyali değildir (ölçümde kenar yok); hafta sonu da çalışır.
**Coin analizi** (`coin.html`, çekirdek `src/scan/coin.js`, arayüz `src/ui/coin.js`): tek coin için 1G/4H/1H/15m,
seçilebilir aileler (PA/SMC, Elliott, Fibonacci + kesişim, formasyon, harmonik, momentum, Wyckoff), dilim tablosu (eğilim,
yapı HH/HL–LH/LL, range konumu, RSI, BTC korelasyonu, BTC'ye göre güç, en iyi long/short çekirdek bölgesi), grafik ve
kurallara dayalı yorum (yön, BTC ilişkisi, konum, bölgede/yaklaşıyor, fib kesişimi, Elliott, momentum, karar notu).
Adres `coin.html#ARB` ile doğrudan açılır. 5m isteğe bağlı (varsayılan kapalı; Telegram uyarısında yok).
Grafik odak modunda seçili kümenin en güçlü 3 sinyalini çizer; **Katmanlar** düğmeleri (FVG / OB / Likidite / Fib, yanında o
dilimdeki sayı) seçilen türün tüm geçerli sinyallerini soluk ve etiketsiz ekler (açıklamada "(katman)"); seçim tarayıcıda
saklanır, "tüm sinyaller" açıkken pasif. FVG/OB/Likidite "Price action / SMC", Fib "Fibonacci + kesişim" ailesindedir.
Grafik **odak modu**: yalnız seçili kümenin en güçlü 3 sinyali çizilir (kart dokununca değişir); fiyat ekseninde yalnız Giriş/Stop/Hedef etiketi kalır, diğer seviye adları çizginin sağ ucunda ve grafiğin altındaki lejantta. "Tüm sinyaller" kutusu her şeyi çizer.
Fib kesişimi (uyarı, preset, coin sayfası) B'nin A'yı geri alma sınırı %88,6 → %100 (çift tepeye yakın düzeltmeler,
MORPHO 26.10); canlı botun 4H puanlamasındaki varsayılan değişmedi. Lab: `fib_cluster_g` (aynı ayar, 15m/1H/4H) ve
`fib_cluster_g_p0` (stop itki başı, TP2 −0,236).
Tarayıcıdaki "Fib kesişimi" preseti min puan 20 → 5 (tek sinyal oluşurken 6–16 puan aldığı için liste hep boştu). Grafikte kesişimin nedeni çizilir: itki (gri, "İtki ucu · 0,618 → fiyat"), A bacağı
(mavi, "B · 1,272×A → fiyat") ve iki seviye noktalı çizgi olarak.

## Neler var

| Grup | Detektör | İçerik |
|---|---|---|
| ICT / SMC | `structure` | Swing etiketleri (HH/HL/LH/LL), **BOS**, **CHoCH**, trend, premium/discount, denge (EQ), **OTE** bölgesi |
| | `fvg` | **Fair Value Gap** (açık / kısmen dolu / dolu), **inversion FVG** |
| | `orderblock` | **Order block** (yer değiştirme öncesi son ters mum), mitigation, **breaker block** |
| | `liquidity` | **Eşit tepe/dip** havuzları, **likidite süpürmesi** (BSL/SSL), kırılım, PDH/PDL, PWH/PWL |
| Fibonacci | `fibonacci` | Son bacakların geri çekilme (0.382–0.886) ve uzantı (1.272–2.618) seviyeleri, iki bacak **çakışması** |
| Elliott Wave | `elliott` | **Dalga-3 giriş setup'ları** (dalga 2 = ABC, kırılım ve limit bölge planı) + kural motoruyla sayım: itki, diagonal, zigzag, flat, üçgen, WXY (F&P / Neely / Kurs kural setleri), hedef ve geçersizlik |
| Formasyonlar | `patterns` | İkili/üçlü tepe-dip, **omuz-baş-omuz** (+ters), simetrik/genişleyen üçgen, rising/falling **wedge**, dikdörtgen, kanal, **bayrak**, fincan-kulp |
| | `triangles` | **Yükselen / alçalan üçgen** ve kırılımları (ölçülü hareket + fib hedefleri) |
| Harmonik | `harmonic` | **Gartley, Bat, Butterfly, Crab, Deep Crab, Shark, Cypher, AB=CD** — tamamlanmış ya da PRZ projeksiyonu |
| Mum | `candlesticks` | Engulfing, hammer / shooting star / pin bar, doji, inside bar, morning / evening star, three soldiers / crows |
| Uyumsuzluk | `divergence` | RSI / MACD / OBV **regular ve gizli** uyumsuzluk |
| Wyckoff | `wyckoff` | Yatay aralıkta **spring**, **upthrust**, SOS, SOW |
| İndikatör | `indicator` | EMA 9/21 ve 50/200 kesişimi, EMA200, **Bollinger/Keltner sıkışması** ve kırılımı, Supertrend, Donchian, Ichimoku (kumo, TK), RSI, Stoch RSI, MACD, ADX, hacim patlaması, VWAP, hacim profili (POC/VAH/VAL), Andrews pitchfork |

Her detektör saf bir fonksiyondur: `detect(ctx) → Signal[]`. Sinyal = tür, yön, güç (0–1), fiyat bölgesi,
durum (aktif / oluşuyor / tetiklendi / dokunulmuş), geçersizlik, hedef, açıklama ve grafik çizim talimatları.

### Confluence puanı
Bir sembol + zaman diliminin sinyalleri fiyat bölgesine göre kümelenir (0,5 × ATR tolerans). Küme puanı:
sinyal gücü × detektör ağırlığı × durum ağırlığı; aynı detektörün tekrarları azalan katkıyla sayılır; farklı
grupların aynı bölgede buluşması bonus alır; fiyata uzaklık ve küme genişliği ceza alır. Aynı sembolde birden
çok zaman dilimi aynı yönü gösteriyorsa **MTF** rozeti ve bonus verilir.
Listede **Min puan** ve **Puan** sıralaması kartta görünen küme puanına göre çalışır (MTF puanı süzmeyi/sırayı aşmaz;
eşitlikte MTF, sonra sinyal sayısı). Ayrıntıdaki "Diğer kümeler" de min puanın altındakileri göstermez.

### Ayarlar bölmesi (Elliott dalga-3)
Araç çubuğunun altındaki **Ayarlar** (klonnist/ew-setup-scanner'dan uyarlandı; bu tarayıcıda saklanır): **Genel** (Elliott kural
seti, SMT referansı/penceresi, "sadece SMT'li limit bölge long'ları") ve **Elliott dalga-3 setup** (Dalga yapısı · Ders kitabı
şekli · Limit bölge · B kırılımı · Hedef ve R:R). **C uzaması** (C uzayınca / alt derecede bitince kurulum düşmez) tarayıcıda
açık, botta kapalı (`cExtend`; bot eski kuralla birebir). Dalga-3 sinyal adında **📐 x/4** (ders kitabı şablonu: net dalga 1,
orantılı ABC, ★ çakışma, süre dengesi) ve **SMT ✓**; notta eksik şartlar, dalga 1 verimi/hızı, "C uzadı". Bot bu ayarları
kullanmaz. Lab ölçümü (`w3_*`, 24 ay 4H ilk 50): SMT ve ders kitabı filtresi kenar vermedi (DURUM 28.10).

### ★ Takip listem
Ayrıntı başlığında **☆ Takibe al**: kurulumun giriş / stop / TP1 / TP2'si botun `buildPlan`'ı ile o an dondurulur (eşikler
gevşek) ve botun `trackPlan`'ı ile izlenir: Bekliyor → Girildi (anlık R) → TP1 görüldü → TP2 — tamam | Stop oldu (TP1 sonrası
başa baş) | Süre doldu (24 saat) | Kaçtı. Her taramada, "Güncelle" ile ve sayfa açıkken 5 dakikada bir güncellenir; durum
değişince bildirim. Not alanı, ✕, "Kapananları sil", JSON dışa/içe aktar. Liste yalnız bu tarayıcıda (`src/watch/watch.js`).
Karta dokununca ayrıntı: grafik (giriş / stop / TP1 / TP2 çizgileri; ★ eklendi, giriş, TP1 ve kapanış işaretleri), takibe
alındığı anki check list, sinyaller ve not.
**Erken hedef (20.11, canlı botla aynı 3 kademe):** yeni kayıtlara erken hedef dondurulur: girişten kâr yönünde %1,2
(`earlyPriceOf`); orada %50 kapat + stop girişe → TP1'de %25 daha + stop erken hedefe → kalan %25 TP2 (oranlar tek yerde:
`WATCH_EARLY`, `src/watch/watch.js`; bot `EARLY_TP` Variables'ı ile aynı, sonradan Variables değişirse buradan güncellenir).
Bot erken hedefi yalnız **4H**'de kullanır; takip listesi **tüm TF'lerde** uygular ama yalnız erken hedef girişle TP1 arasındaysa
(değilse kayıt erken hedefsiz, eski "TP1'de yarı + başa baş" düzeniyle). TP2 = TP1 ise ara kademe yok (erken %50 + TP2 %50).
İzleme botun `trackPlan`'ı (durumlar: Erken hedef görüldü → başa baş / TP1 sonrası erken hedefte stop / TP2), R sinyal sayfasının
`finalR` / `planOpenR`'si (`src/ui/signals-lib.js`). Elle kayıtta isteğe bağlı "Erken hedef" kutusu (boş = yok; giriş ile TP1
arasında olmalı). Kartta / ayrıntıda Erken satırı (fiyat · R · pay), zaman çizelgesinde ve grafikte (sarı noktalı çizgi + işaret);
taramadaki plan özetinde de görünür. **Eski kayıtlar** (alan yok) değişmez, eski kuralla izlenir. Test: `tests/watch-early.test.js`.

**⭐ Takip bildirimi (uygulama kapalıyken, 22.11):** `.github/workflows/watch.yml` → `bot/watch/run.mjs` (çekirdek
`bot/watch/notify.js`). ☁ bulut kaydındaki `watch.json`'u okur, açık kayıtları sayfayla **aynı** mantıkla günceller
(`src/watch/refresh.js`: grup / mum sayısı + `updateWatch`; OKX, kaydın kendi TF'si) ve yeni olayları (Teyit bekleniyor,
Girildi, Erken hedef, TP1, kapanış: TP2 / stop / başa baş / süre doldu / kaçtı …) **kişisel** Telegram sohbetine
(`TELEGRAM_CHAT_ID`, sabah özetiyle aynı; ortak sinyal kanalına değil) "⭐ Takip · BTC 15m LONG — Girildi" biçiminde, koşu başına tek
mesajda yazar. Çift bildirim engeli: belgedeki `meta.watchNotify` defteri (kayıt başına bildirilen aşamalar; önce defter yazılır, sonra
gönderilir; gönderim kesin başarısızsa defter geri alınır). Olay yoksa belgeye yazmaz; ana depoya commit atmaz; log yalnız sayı yazar.
Bot kayıtların `updatedAt`'ini yalnız 1 ms artırır (telefondaki not / etiket düzenlemesi birleştirmede kazanır). Ayar: Variables
`WATCH_NOTIFY=1`; Secrets `WATCH_REPO` (owner/ad), `WATCH_TOKEN` (yalnız o depoya Contents okuma/yazma), `TELEGRAM_BOT_TOKEN`,
`TELEGRAM_CHAT_ID`. Tetik: dış zamanlayıcı (cron-job.org) 1–2 dakikada bir `POST /repos/<owner>/<repo>/actions/workflows/watch.yml/dispatches`
(`{"ref":"<dal>"}`, Actions: write izinli ayrı ince token); `*/5` GitHub cron yalnız yedek. Test: `tests/watch-notify.test.js`.

**Yapı katmanı** (tarayıcı ayrıntısında "Yapı HH/HL · BOS" kutusu, coin sayfasında Katmanlar → "Yapı"): son 8 swing noktası
HH/HL/LH/LL etiketiyle ve son 4 yapı kırılımı (BOS/CHoCH) kesikli çizgi + etiketle (`structureOverlay`, yapı detektörüyle
aynı pivotlar). Seçim tarayıcıda saklanır.

**Resim olarak paylaş** (21.11, `src/ui/share-card.js`): sonuç satırında, ayrıntıda ve ★ takip kartı / ayrıntısında **⤴ Paylaş**.
Sinyal kartı 1080 px genişlikte PNG olarak çizilir (Canvas 2D, kütüphanesiz): coin · TF · yön · küme puanı · ✓ n/8 · UTC saat, fiyat ve
bölge, Giriş / Stop (%) / Erken (R, pay) / TP1 / TP2 (R), son 90 mumun grafiği (seviye çizgileri takip grafiğinin renkleriyle) ve ilk
6 yapı. Plan kurulamayan satırda "Plan kurulamadı (neden)" + grafik + yapılar. Paylaşım sayfası varsa (iOS / Android) oradan; yoksa
panoya kopyalanır, o da olmazsa indirilir (`<coin>-<tf>-<yön>-<tarih>.png`). Resimde not / etiket / hesap bilgisi yok. Takip kaydında
seviyeler dondurulmuş kayıttan, grafik önbellekteki mumlardan (yoksa grafiksiz). Saf model `shareCardModel`; test `tests/share-card.test.js`.

### İşlem check list'i (8 madde)
Ayrıntıda grafiğin altında **Check list x/8** (`src/scan/checklist.js`, kullanıcı onayı 28.10): BTC günlük rejimi aynı yön ·
coin'in üst TF trendi aynı yön · BTC'ye göre güç işlem yönünde · limit giriş · bölgeye yavaş yaklaşma (düşen bıçak değil) ·
hafta içi · stop ≥ %0,8 · giriş→TP1 yolunda ters FVG/OB yok. Her madde ✓ / ✗ / ? ve ölçüm etiketi (sağlam / zayıf + /
tutarsız); FVG/OB detektörleri preset'ten bağımsız çalıştırılır. Madde sayısı ve ağırlıklı puan ölçümde ayırt etmedi
(kontrol aracı, karar aracı değil). "Hedefte likidite" (olumsuz) ve "≥ 2 yöntem" (etkisiz) ölçüm sonrası çıkarıldı.
★ Takibe alınan kayda o anki check list dondurulur (kartta ✓ n/8).
**Sonuç listesinde** (21.11): her satırda **✓ n/8** rozeti ve araç çubuğunda **Check list** süzgeci (Hepsi / ≥ 4…≥ 7 / 8 de 8; plan kurulamayan satırlar süzgeç açıkken gizlenir).
Check list'ler tarama bittikten sonra arka planda (en çok 4 eşzamanlı) hesaplanır; süzgeç açıkken liste dolarken "Check list hesaplanıyor… k/N" görünür.
Üst TF / BTC 1D mumları için coin başına ek istek gider (`state.cache` ile paylaşılır). Süzgeç `passesMinCheck` (saf, test edilir).
**Yol engelleri** (20.11, `pathObstacles` / `pathDetail` / `pathOverlay`, `src/scan/checklist.js`): madde 8'in ayrıntısı giriş→TP2 yolundaki
tüm **engelleri** (ters yönlü, ölü olmayan FVG / iFVG / Order Block / Breaker; giriş + 0,1 ATR ötesi) ve yol üstü **likiditeyi** (alınmamış
EQH/EQL, PDH/PDL/PWH/PWL "yakın"; yalnız işlem yönündeki taraf — long'da tepe, short'ta dip; süpürülmüş / kırılmış sayılmaz) girişe R uzaklığına
göre sıralı listeler: "0,8R FVG ↓ · 3,9R Order Block ↓ (TP1 sonrası) · likidite: 1,9R EQH", hedef likiditenin ≤ 0,3R ötesindeyse
"⚠ TP1 likiditenin 0,2R ötesinde". Likidite olası dönüş noktasıdır, ✓/✗'e girmez; **✓/✗ eski kuralla aynı** (yalnız giriş→TP1 engelleri,
ölçüm buna dayanır). Grafikte "Yol engelleri" seçeneği: engel = turuncu kutu (açık turuncu = TP1 sonrası), likidite = camgöbeği kesikli çizgi.
Yalnız gösterim; ölçülmedi.
**Ölçüm** (`backtest/checklist.mjs`, Actions → backtest → `mode=checklist`, rapor `docs/backtest/checklist.json`): son tam
koşunun planlarında her planın karar anında maddeler (yalnız o ana kadarki veri) → (A) tüm planlar, temel çıkış ve (B) canlı
4H düzeni; madde madde etki (✓ − ✗ ort. R), ağırlıksız sayım kovaları ve eğitim diliminden öğrenilen ağırlıklarla puan
(doğrulamada üçte birlik dilimler); hepsi hedge'li de (`backtest/checklistReport.js`).

### Presetler
**Hepsi**, **ICT giriş**, **Elliott 3. dalga**, **EW diyagonal**, **EW zigzag**, **EW flat**, **EW düzeltmeler**,
**Harmonik PRZ**, **Kırılım**, **Dönüş**. "Detektörler ve ağırlıklar" panelinden her detektör ayrı ayrı açılıp
kapatılabilir ve ağırlığı değiştirilebilir ("Özel"). Elliott kalıbına özgü presetler yalnız kural motorunun geçerli
saydığı o kalıbın sayımlarını listeler (`detectorOpts.elliott.patterns`; dalga-3 setup'ları kapalı): diyagonal
(leading/ending, daralan/genişleyen; tamamlananda ters yön hedefi), zigzag (5-3-5; C hedefi ve tamamlanmış zigzag
sonrası trend yönü), flat (3-3-5; regular/expanded/running). Tek detektör olduğundan küme puanı düşüktür, eşik 20.

### Ekran görüntüsü yorumu
Sayfanın altındaki panele bir grafik görseli bırak / yapıştır, odak seç (genel, ICT, Elliott, Fib+harmonik,
formasyon) ve **kendi Anthropic API anahtarınla** yorum al. Anahtar yalnızca tarayıcının `localStorage`'ında
tutulur; istek doğrudan `api.anthropic.com`'a gider (sunucu yok). Anahtar yoksa görseli Claude sohbetine
yapıştırmak da olur.

## Telegram sinyal botu (15 dakikada bir, GitHub Actions)

`bot/run.mjs` aynı tarama motorunu Node ile koşturur, kural motorundan plan çıkarır (giriş bölgesi, stop, TP1, TP2, R:R),
planı **Claude**'a değerlendirtir (take / wait / skip, güven, gerekçe, kanıt, geçersizlik) ve Telegram'a gönderir.
Gönderilen planlar takip edilir: giriş bölgesine geldi → TP1 → TP2 / stop / süresi doldu güncellemeleri ve günlük özet.

**Zaman dilimine ve yöne göre kurallar** (laboratuvarda short her ailede negatif, 15m en kötü TF çıktı; kapatılmadı,
girişler sıkılaştırıldı). **BTC piyasa okuması** (`src/scan/regime.js` `marketRead`): günlük (kapanış vs EMA50), 4H ve
1H eğilimi (kapanış EMA50 tarafı + EMA50 eğimi + ADX ≥ 20 ile DI yönü; çelişirse "yatay"), 4 ve 24 saatlik getiri.
"BTC rejimiyle aynı yön" şartı TF'ye göre okunur: **15m/1H için 4H eğilimi** (yatayken şartlı yön yok → o TF'de sinyal
yok), **4H için günlük**. Böylece BTC saatlerce düşerken günlük rejim "yükseliş" dese de 1H short'lar açılabilir.
- **15m:** puan ≥ 80, MTF zorunlu, ADX ≥ 35 ve ±DI yön uyumu, EMA200'ün doğru tarafı, BTC rejimiyle aynı yön, 12 saat
  cooldown, tur başına en fazla 1 mesaj.
- **1H:** puan ≥ 70, MTF, ADX ≥ 25 yön uyumlu, EMA200 tarafı. **4H:** puan ≥ 65.
- **Short (tüm TF'ler, `SHORT_RULE`):** TF eşiği + 10 puan, MTF zorunlu, ADX ≥ 30 (TF'ninki daha yüksekse o) yön uyumlu,
  EMA200 tarafı, BTC rejimi düşüşte, 12 saat cooldown.
- Ajan adayları aynı yön kurallarını kullanır (puan eşiği 10 düşük). Elenme nedenlerinde "BTC rejimi ters" görünür.
- **BTC'ye göre göreli güç** (`src/scan/relative.js`): her satırda `trend.rsBtc` (coin/BTC oranının son 20 bardaki %
  değişimi) ve `trend.rsSide` (oran EMA50 üstünde +1 / altında −1). Tarayıcıda "vs BTC" çipi, Telegram gerekçesinde
  "BTC'ye göre 20 bar". Kural `rsBtc: "with"` (vars. kapalı): long yalnız BTC'den güçlü coinde (rsSide +1 ve rs > 0),
  short yalnız zayıfta. Örn. `SHORT_RULE={"rsBtc":"with"}` ya da `TF_RULES={"1H":{"rsBtc":"with"}}`.
- **BTC bağımlılığı ölçümü:** sinyal geçmişi `btcAtSend`/`btcAtClose`/`rsBtc`, ajan işlemleri `btcAtOpen`/`btcAtClose`/
  `btcPct` kaydeder; `signals.html` ve `agent.html` "BTC bağımlılığı" bölümünde BTC ters/lehte giderken sonuçlar ve
  R ~ BTC korelasyonu; laboratuvarda her aile için `byBtc` kırılımı ve BTC betası (`lab.html`). 12 ay 4H koşusunda
  tüm ailelerde r 0,55–0,74 ve BTC ±1% iken hepsi negatif çıktı: kazanç BTC'nin yönünden geliyordu. **Hedge'li R:**
  her işlemin yanına eşit nominalde ters BTC pozisyonu konmuş gibi (`hedgedR = R − d·BTC%/stop% − hedge komisyonu`);
  `hedged` istatistikleri aynı sıkı ölçütle "hedge'li aday" verir. Pozitifse coin seçiminde BTC'den bağımsız kenar var. Momentum laboratuvarı
  `rank: 'rel'` varyantları (BTC'ye göre fazla getiriyle sıralama: `xsmom_l28_k5_short_rel`, `_ls_rel`); canlı portföy
  `MOMENTUM_RANK=rel` ile aynı sıralamaya geçer (vars. `abs`).
- Ezme: `TF_RULES` (ör. `{"15m":{"minScore":85,"long":{"trendAdxMin":30}},"4H":{"requireMtf":true}}`; TF içinde
  `long`/`short` alt kuralı), `SHORT_RULE` (ör. `{"scoreAdd":5,"btcRegime":null}`).
- **Düşen bıçak koruması (`KNIFE_GUARD`, vars. kapalı):** limit giriş çoğu zaman fiyat bölgeye en sert geldiğinde dolar
  (ters seçim; canlı geçmişte gönderimden 4–24 saat sonra dolan 15 işlemin 15'i stop). Ölçü: dolum mumu dahil son 3 mumda
  giriş yönüne ters hareket ÷ ATR (`approachAtr`) ve dolum mumu boyu ÷ ATR (`fillBarAtr`). Hızlı gelişte (> 2 ATR ya da
  dolum mumu > 1,5 ATR) emir dolmaz → "teyit bekliyor"; sonraki 3 **kapanmış** mumda teyit mumu (long: kapanış bölge üst
  kenarı ya da önceki mumun tepesi üstünde; short ayna) gelirse o mumun kapanışından girilir, teyitten önce stop geçilirse
  plan iptal (`knife`, işlem yok), teyit gelmezse süresi dolar. Sinyal takibi ve ajan limit emirleri (15m mumlarla) aynı
  kuralı uygular. **Sinyal mumu penceresi (19.11):** sinyal 4H mumun ortasında gönderilirse gönderimden sonra açılan 15m
  mumlar (gönderimi içeren 15m mumu sayılmaz) ilk 4H açılışına kadar ayrıca işlenir (`windowTrack`): dolum (`filledAt` = 15m
  mumu), girişsiz TP1 (kaçtı), stop, bıçak (ölçü: o ana kadarki 4H mumu; teyit sonraki 4H mumlarda); dolum 15m mumunda hedef sayılmaz.
  `KNIFE_GUARD=1` ya da JSON `{"maxApproachAtr":2,"maxFillBarAtr":1.5,"confirmBars":3,"skip":false}`
  (`skip`: teyit beklemeden atla). Backtest raporu ve tarama `byApproach` kırılımını (piyasa · yavaş < 1 ATR · orta 1–2 ·
  hızlı > 2) ve üç "düşen bıçak" varyantını gösterir (`sweep.html`); canlıda açmadan önce `mode: sweep` sonucuna bakın.
- **Kayıp kesici giriş kuralları (bayrakla):** `LIMIT_ONLY=1` (gönderim anında fiyat zaten bölgedeyse gönderme),
  `DEDUP_WAITING=1` (aynı coin + yön + TF'de hâlâ bekleyen planla girişi %0,1 içinde aynı olan yeni plan ayrı sinyal olarak gönderilmez; tolerans `DEDUP_PCT`; varsayılan kapalı;
  19.11'den beri riski tam açık plan — `active` / `confirming` — da engeller, ret nedeni "aynı girişli plan açık" (`sameOpen`); `early` / `tp1` engellemez),
  `MAX_OPEN_SAME=10` (aynı yönde açık plan, bekleyen + dolmuş, sınıra ulaştıysa yeni sinyal gönderilmez; red nedeni "aynı yönde açık sınırı"; boş / 0 = sınır yok, varsayılan kapalı; ölçüm `docs/arastirma/on-kayit-ters-gun.md`: kenar yaratmaz, ters günün boyunu sınırlar),
  `SKIP_WEEKEND=1` (UTC Cumartesi/Pazar yeni sinyal yok; açık planların takibi sürer), TF kapatma
  `TF_RULES={"15m":{"off":true}}` (tarama ve ajanın 15m takibi sürer). Alanlar TF/yön kuralı olarak da verilebilir
  (`limitOnly`, `skipWeekend`, `off`). 6 aylık hedefli taramada (doğrulama 28.08 sonrası) temel −0,132R iken
  düşen bıçak koruması + hafta sonu hariç + yalnız limit + yalnız 1H/4H birlikte +0,028R (PF 1,05, n 2 734; eğitim
  −0,032R). Etkiler toplanıyor ama sonuç başabaş ve çok varyant içinden seçildi: kenar değil, kayıp kesici; ileriye
  dönük kâğıt sonuçla doğrulanmalı.
- **Zaman stopu (`TIME_STOP`, vars. kapalı):** dolumdan N mum içinde TP1 görülmezse işlem mum kapanışından kapatılır
  (`TIME_STOP=8` ya da `{"bars":8,"minMfeR":0.5}` = 8 mumda en iyi hareket 0,5R'nin altındaysa). Mum, sinyalin
  kendi TF'si (15m: 15 dk, 1H: 1 saat, 4H: 4 saat). TP1 sonrası işlemler etkilenmez (stop zaten başabaşta). Sinyal
  takibi (`timeout` durumu, Telegram ⏱️) ve ajan pozisyonları aynı kuralı uygular. Tarama varyantları: 4 / 8 / 16 mum,
  "8 mumda MFE < 0,5R", en iyi düzenle birlikte 8 ve 16 mum; `sweep.html` "TP1'e ulaşma süresi" tablosu.
  6 ayda hiçbir zaman stopu varyantı temeli geçmedi (TP1'e ulaşanların ~%30'u 16 mumdan sonra ulaşıyor); kapalı tutun.
- **Erken kâr al (`EARLY_TP`, vars. kapalı):** `{"pct":1.2,"portion":0.8,"tfs":["4H"]}` = listedeki TF planlarında fiyat
  girişten %1,2 lehte gidince pozisyonun %80'i kapatılır, stop girişe çekilir, kalan %20 TP2'ye (TP1 kullanılmaz).
  Sinyal mesajında "⚡ Erken hedef" satırı; takip durumları `early` → `done` | `be`; sinyal sayfası R'si
  0,8 × erken R + 0,2 × (TP2 R | 0); ajan pozisyonları aynı kısmi kapanışı yapar. 12 aylık tam koşuda (1H/4H;
  doğrulama 13.07.2026 sonrası) düşen bıçak koruması + hafta sonu hariç + yalnız limit + bu yönetim **4H'de eğitim
  +0,064R (PF 1,29, n 1 404) / doğrulama +0,097R (PF 1,44, n 992)**; 1H ≈ 0. Tarama hedge'li R'yi (kısmi çıkışlı, eşit
  nominal ters BTC) ve R ~ BTC korelasyonunu da raporlar (`sweep.html` "Hedefli birleşimler — zaman dilimine göre");
  canlıya almadan önce 4H hedge'li doğrulama R'sine bakın.
- **Üst zaman dilimi eğilimi (`HTF_TREND`, vars. kapalı):** sistem üst TF'ye zaten iki yoldan bakar — MTF uyumu
  (taranan TF'lerden en az ikisinin *kurulum yönü* aynı; `REQUIRE_MTF`) ve BTC rejimi (`btcRegime`: 15m/1H → BTC 4H,
  4H → BTC günlük). Bu bayrak üçüncüsünü ekler: **coin'in kendi** bir üst TF eğilimi (15m→1H, 1H→4H, 4H→1D; EMA50
  tarafı + eğimi + ADX/DI, kapanmış mumlarla). `HTF_TREND=with` aynı yön ister, `notAgainst` yalnız ters trendi eler
  (yatay/veri yok geçer); TF/yön kuralı alanı `htfTrend` olarak da verilebilir. 4H için günlük mumlar yalnız adaylar
  için indirilir (tur başına ≤ 10). Tarama varyantları "üst TF eğilimi aynı yön / ters değil" ve temel kırılımı
  `byHtfTrend` (`sweep.html`); 6 ve 12 aylık koşularda "üst TF'de aynı yönde plan" filtresi kötüleştirmişti, eğilim
  filtresi ölçülmeden açılmaz.
  Tarama varyantı alanı `btcTrend` (`with` | `against`): BTC günlük yönü (kapanmış günlük mum vs EMA50, karar anında; canlıdaki
  `btcRegime` karşılığı), seri yoksa plan elenir. Denetçi / araştırmacı `variantSpec` isteğinde `trend` (adx | ema | both),
  `htfTrend` (with | notAgainst) ve `btcTrend` için listede olmayan değer isteği tümden reddedilir (`parseVariantSpec` → null).

### Fib kesişimi (0,618 × 1,272)
Bir itkiden (P0→P1) sonra ABC düzeltmesi: giriş bölgesi = itkinin **0,618 geri çekilmesi** ile düzeltmenin ilk bacağı
**A'nın B'den ölçülen 1,272 uzantısı** (C = 1,272 × A) aynı yerdeyse (≤ 0,5 ATR); yön itkinin yönü (düzeltme biter,
trend sürer). Stop itkinin 0,886'sının 0,2 ATR ötesi, hedef 1 itki ucu, hedef 2 itki ucu + 0,272 L. Diğer oranlar
(0,5/0,786 × 1,382/1,618) da kabul edilir; 0,618×1,272 öncelikli. Tarayıcıda "Fib kesişimi (0,618×1,272)" preseti
(`fibonacci.only='cluster'`) yalnız bu sinyali gösterir (giriş/stop/hedef çizgileriyle); diğer presetlerde de fib
grubunda yer alır. Laboratuvar aileleri `fib_cluster_c` (tüm oran çiftleri) ve `fib_cluster_c_strict` (yalnız
0,618×1,272, tol 0,3 ATR): fiyat bölgeye gelmeden limit emir, 24 saat geçerli, half_be çıkış.
24 ay 1H/4H sonucu (hedge'siz): loose eğitim −0,19R / doğrulama −0,12R (kazanma %22), strict −0,11 / −0,015R
(kazanma %35); dolum oranı %12–18 (sinyallerin yarısında fiyat bölgeye gelmeden itki ucunu geçiyor). Kenar yok.
Not: lab hedge'li R'si limit girişli ailelerde önceden sinyal mumundan hesaplanıyordu; artık dolum zamanından.
**İç dalga sayımı etiketi (15.11, yalnız bilgi):** kesişim sinyali itkinin (P0→P1) ve A bacağının iç sayımını taşır
(`src/ew/innerCount.js`: bacak içinde aynı ZigZag, eşik = kesişimi bulan k'nın yarısı × sinyal anı ATR'si; sınıflar tek parça /
3'lü / 5'li ✓ / 5'li ✗ / 7+, 5'li ✓ = 3. dalga en kısa değil ve 4. dalga 1.'nin ucunu aşmıyor). `meta.wave`'e yazılır; tarayıcıda
sonuç kartı rozetinde, sinyal kartında ve coin sayfası küme rozetlerinde "İtki: 5'li ✓ · A: 3'lü" görünür, fib kesişimi presetlerinde
(`waveNote: true`) not metnine de eklenir. Puanı, planı, sinyalin çıkıp çıkmamasını değiştirmez; canlı botun not metni aynı kalır.
Ayırma gücü ön kayıtlı ölçülür (`docs/arastirma/on-kayit-fib-dalga.md`): `backtest/lab/fibwave.mjs` (Actions `backtest.yml` mode
`fibwave` → `docs/backtest/fib-wave.json`; taban `fib_cluster_g`, ilk 50, 5m 6 ay + 15m 24 ay; fark = ort. R(itki 5'li ✓) −
ort. R(diğerleri), %95 gün bloklu bootstrap, eğitim / doğrulama; bilgi satırları sınıf × yön, A sınıfı, düşük maliyet). Deneme:
`--fixture` ya da `--coins BTC,ETH --days 5m:5,15m:10 --out <geçici>` (docs/backtest'e yazmaz); `--tfs 5m` tek TF (dosya birleşir).

Elliott hocasının yöntemi (4H, 36 ay, ilk 50): `node backtest/lab/elliott-hoca.mjs` → `docs/backtest/elliott-hoca.json` (kurallar
`backtest/lab/elliott-hoca.js`, ön kayıt `docs/arastirma/on-kayit-elliott-hoca.md`; sonuç: geçmedi / sonuçsuz, kural değil).
4. dalga, yavaş geliş şartıyla (1H + 4H, 2021–2023 + 2024–2026): `node backtest/lab/dalga4-yavas.mjs` → `docs/backtest/dalga4-yavas.json`
(ön kayıt `docs/arastirma/on-kayit-dalga4-yavas.md`; sonuç: geçmedi, kural değil).
Tarayıcıda ayrı preset: "4. dalga 0,382 (testi geçmedi)" (`ew_wave4`) — uyarı etiketiyle bakılacak yer; kural `src/ew/wave4.js` (ölçümle
ortak), detektör `src/detectors/wave4.js`, yalnız `fibonacci.only: 'wave4'` ile çalışır: diğer presetlere, onların puanına ve bota girmez.

### SMC: süpürme → MSS → FVG %50 (arkadaşın kuralı)
Lab aileleri `w3_*` (`backtest/lab/wave3.js`, 4H): dalga-3 limit bölge (dalga 2 sürerken, yakın kenar tek limit, 96 saat,
TP1 1 × dalga 1, TP2 1,618 ×, half_be); `_legacy` eski C kuralı, `_long`, `_long_smt` / `_long_nosmt` (SMT ✓ / değil),
`_tb3` / `_tb4` / `_tb_low` (ders kitabı ≥ 3/4, 4/4, ≤ 2/4). Tarama mum başına bir kez (aileler paylaşır).

**Motor = canlı takip eşliği** (`tests/parity.test.js`, 13.11): 1200 rastgele fiyat yolunda (sabit tohum) "artımlı tur = tek geçiş" ve "motor = canlı takip"
eşitlikleri sınanır; bilinen iki fark (erken hedefsiz düzen: NB, F1) `todo` olarak kayıtlı. Bıçak kararının girdisi motor seçeneği `knifeBar`:
`'touch'` (varsayılan, dokunma anına kadar; kötümser sınır) · `'lowerBar'` (girişe dokunan alt TF mumunun sonuna kadar; 15m ile canlıyla aynı, yeniden
oynatma bunu kullanır; 1H ile hafif iyimser) · `'full'` (eski: tam mum, ileriye bakar). Taramada karşılaştırma varyantları: "eski bıçak kararı (tam mum,
iyimser)" ve "bıçak kararı: dokunan 1H mumun sonuna kadar · sıra 1H".

**Yeniden puanlama katmanı** (`docs/signals/rescored.json`): canlı takip hatasından etkilenen sinyallerin düzeltilmiş durum/R'si; ham kayıt (`history.json`) değişmez. Sayfa, denetçi ve haftalık rapor `applyRescore` (`src/ui/signals-lib.js`) ile bu değerleri kullanır; sayfada ↻ işareti. Ölçüt: düzeltilmiş takip kodu ve motor gerçek 4H + 15m mumlarla aynı sonucu veriyor ve kayıttan farklı (`backtest/replay`).

**Ölçüm raporu okuma kuralı** (13.11): tarama ve lab satırlarında `realistic` (dolum mumu sırası gerçekçi mi), `strict` (sıkı ölçüt: iki dilimde n ≥ 100,
ort. R > 0, PF > 1,1 ve gerçekçi), `ci90` (ort. R için %90 güven aralığı; aynı gün açılan işlemler birlikte örneklenir) ve `inconclusive` (n < 100)
alanları; sayfalarda "iyimser dolum mumu" rozetli satırlar ölçüt dışıdır. `hedgedOpen` = BTC hedge'i dolum mumunun açılışından (eski `hedged`
kapanışından; gerçek değer ikisinin arasında). Lab varsayılanı 13 aile (`--strategies all` = 66), `--fillbar skip`, fonlama `--funding` (motor artık
her ailede uygular). Tarama "canlıya eşit: …" satırları canlı botun long/short kurallarını ve bekleme süresini uygular (`byDir` = long / short kırılımı). "canlıya eşit (bugün): …" satırı bugünkü Variables'ı da uygular (bıçak koruması yok, aynı yönde ≤ 10 açık; 30.11) ve denetçinin beklenti satırıdır (`expectedOf`; düzen `expected.setup` alanında, satır adı ezilen taban adımlarını taşıyabileceği için addan okunmaz). Tam koşu 15m mumlarını yalnız çoklu TF uyumu için de yükler (`--mtfExtra 15m`, simüle edilmez): canlı 15m+1H+4H tarar, uyum çarpanı 3 TF'de ×1,30 → 15m'siz satırlar canlı sinyallerin küçük bir alt kümesidir (`liveInfo.mtfTfs`'e bak).

**Aşama 0 teşhis** (`backtest/diag.mjs`, 13.11; Actions `backtest.yml` mode `diag` → `docs/backtest/diag.json`): canlı 4H evreninde D1 giriş kalitesi (sinyal sonrası 6 / 12 / 24 mum getiri, MFE, MAE ↔ plasebo A aynı coin rastgele an · plasebo B aynı an rastgele coin · A-eğilim, bilgi amaçlı), D2 kaçan / süresi dolan planlar piyasa girişiyle, D3 stop sonrası devam, D4 brüt ↔ net maliyet. Tanımlar ve yorum kuralları ölçümden önce yazıldı: `docs/arastirma/on-kayit.md`.

**Aşama 1 ölçümü** (`backtest/stage1.mjs`, 13.11; Actions `backtest.yml` mode `stage1`, girdi `lock` 0 / 1 → `docs/backtest/stage1.json`): ön kayıtlı üç hipotez — H1 BTC'ye göre güç koşulu (28 gün, üst / alt üçte bir), H4 portföy sınırı (yön başına N = 3 / 5), H5 komisyon sınırı (motor `feeMakerPct`: limit dolumlarına yapıcı oranı; verilmezse eski model). 28 aylık ayrı plan seti (`backtest/stage1-data/`, yayınlanmaz); son 12 ay geliştirme, önceki 12 ay kilitli dilim — `lock=0` kilitli dilimi hiç hesaplamaz, `lock=1` tek bakış. Tanımlar: `docs/arastirma/on-kayit.md`.

**Puan dökümü** (13.11): `scoreCluster` her küme için `breakdown` (detektör başına katkı, çeşitlilik / yakınlık / genişlik çarpanları) döndürür; plan `bd` alanında taşır, geçmiş kaydına yazılır. Telegram kurulum mesajında `Döküm: OB %28 · FVG %22 · … | çeşitlilik ×1,36 · yakınlık ×0,92 | küme 58 → 3 TF uyumu 75` satırı, `signals.html`'de puan hücresinin üzerine gelince aynı metin (`breakdownText`, `src/ui/signals-lib.js`). Yalnız gösterim: puan ve seçim değişmez. Detektör ağırlıkları `src/scan/registry.js` (elle verilmiş).

**Momentum M0 teşhis** (`backtest/mom-diag.mjs`, 13.11; Actions `backtest.yml` mode `momdiag` → `docs/backtest/mom-diag.json`): M0a canlı kâğıt portföy ↔ backtest uyumu ve kaybın ayrışması, M0b sıralamada bilgi (beşte birlikler + rastgele 5 coin plasebosu), M0c gerçek fonlama ↔ varsayılan, M0d 7 varyant yan yana. Yalnız geliştirme dilimi; kilitli döneme (24.11.2022–24.11.2024) ait getiri hesaplanmaz (`lockedLeaks` denetimi). Tanımlar: `docs/arastirma/on-kayit-momentum.md`.

**Momentum M1 ölçümü** (`backtest/mom-stage1.mjs`, 13.11; Actions `backtest.yml` mode `momstage1`, girdi `lock` 0 / 1 → `docs/backtest/mom-stage1.json`): ön kayıtlı taban doğrulaması (T = `xsmom_l28_k5_short_rel` + BTC hedge) ve üç hipotez (HM1 long-short, HM2 ters-oynaklık boyut, HM3 sıralamada son 7 günü atla — `momentumAt` `p.skip`), pencere 14 / 56 plato satırları; geliştirme 24.11.2024 →, kilitli dönem 24.11.2022–24.11.2024 (`lock=0` hesaplamaz). Canlı portföyün yeniden oynatması: `backtest/mom-replay.js` (`mom-diag.json` → `m0a.replay`). Tanımlar: `docs/arastirma/on-kayit-momentum.md`.

**Momentum kaydı** (14.11): `MOMENTUM_RESET=<etiket>` (kod varsayılanı `2026-11-14`; Variable ile yeni etiket) — portföyün etiketi farklıysa yayın `docs/agent/archive/momentum-<eski etiket|ilk>/momentum.json`'a kopyalanır, 300 USDT'ye sıfırlanır, ilk dengeleme sonraki pazartesi 00:00 UTC (hafta ortası açılış yok). Yeniden boyutlamada (küçültme) gerçekleşen K/Z işlem listesine kısmi satır olarak yazılır (`reason: 'resize'`, `partial: true`; `stats.resizes` / `stats.resizePnl`); kazanma oranı ve işlem sayısı yalnız tam kapanışlardan. İleriye dönük izleme tanımı ve 17.05.2027 ara bakışı: `docs/arastirma/on-kayit-momentum.md`.

**Bilgi taraması** (`backtest/screen.mjs`, 14.11; Actions `backtest.yml` mode `screen` → `docs/backtest/screen.json`): strateji değil, olay / grup sonrası göreli getiri ↔ aynı gün rastgele coin plasebosu — K1 pump sonrası (+%25, hacim 3×), K2 sert düşüş (−%20), K3 günlük yapı sinyalleri (1D planlar, iki plasebo), K4 yeni listelenenler (60–120 gün), K5 fonlama beşte birlikleri (bilgi), K6 yüksek oynaklık. İki yarı (2022–2024, 2024–2026), %99 aralık + plasebo %1 ucu. Tanımlar: `docs/arastirma/on-kayit-tarama.md`.

**Fonlama geliri (taşıma) ölçümü** (`backtest/carry.mjs`, 14.11; yerelde `NODE_USE_ENV_PROXY=1 node backtest/carry.mjs`, Actions `backtest.yml` mode `carry` → `docs/backtest/carry.json`): Hyperliquid saatlik fonlama geçmişi (2023-06 →), C1 yıllık fonlama, C2 kalıcılık, C3 üç kural (R1 BTC + ETH sürekli, R2 haftalık en yüksek 5, R3 BTC eşik anahtarı) maliyet %0,39 ve toplam sermaye üzerinden; Actions'ta OKX ~100 günle çapraz ölçek. Yön tahmini yok; baz ve teminat riski simüle edilmez. Tanımlar: `docs/arastirma/on-kayit-fonlama.md`; kaynak özeti: `docs/arastirma/kaynaklar-fonlama-seviye.md`.

**Sahte seviye testi** (`backtest/levels.mjs`, 14.11; Actions `backtest.yml` mode `levels` → `docs/backtest/levels.json`): "inanılan seviyeler gerçekten tepki çekiyor mu" — S1 fib geri çekilme 0,382 / 0,5 / 0,618 ↔ komşu sahte seviyeler 0,31 / 0,44 / 0,56 / 0,66 (nedensel zigzag, bacak ≥ 10 ATR), S2 yuvarlak sayılar ↔ ötelenmiş sahte seviyeler; ölçü tepki oranı farkı, iki yarıda %99 aralık. Strateji değil. Tanımlar: `docs/arastirma/on-kayit-seviye.md`.

**Rejim haritası + trend testi** (`backtest/regime-map.mjs`, 14.11; Actions `backtest.yml` mode `regimemap` → `docs/backtest/regime-map.json`): durumlar (trend = günlük SMA50 / SMA200 dizilimi; oynaklık; fonlama), HT1 "trend yönünde işlem" (BTC + ETH, yukarıda long / aşağıda short / karışıkta boş; bağımsız dönem = 24.11.2022 öncesi; long ve short bacak ayrı; plato 30 / 150 ve 70 / 250), HT2 alt coin sepeti (bilgi), ve betimsel harita (4H sinyaller, momentum, fonlama geliri × durum). Tanımlar: `docs/arastirma/on-kayit-rejim.md`.

**Durum satırı** (`bot/status.js`, 14.11): günlük özet mesajında `Durum: BTC trend … (50/200 günlük) · kısa vade … (4H: 12s/1g/1h) · oynaklık … · fonlama …` — BTC günlük SMA50 / 200 dizilimi, 4H kısa vade dizilimi (kapanış / SMA3 / SMA6 / SMA42), 30 günlük oynaklık ÷ 365 günlük medyanı, son 7 günün fonlaması (OKX, 8 saatlik eşdeğer; > %0,010 yüksek, < %0,0033 düşük). **Yalnız gösterim**; tanımlar `backtest/regime-map.js` ile ortak, dinamik içe aktarılır (hata olursa satır boş kalır, özet yine gider).

**Gölge etiketler** (`bot/shadow.js`, 13.11): gönderilen her sinyalin geçmiş kaydına `shadow` nesnesi yazılır — `offMin` (mum içinde gönderim dakikası), `openSame` / `openAll` (o an açık plan sayısı), `riskPct`, `rs` / `rsRank` / `rsN` (BTC'ye göre güç ve o turdaki sırası), `funding` / `fundingIntH` / `fundingBtc` (fonlama oranı, dönemi), `oiChg24h` (açık pozisyonun 24 saatlik değişimi; `state.oiSnap` saatlik görüntülerinden), `pathN1` / `pathN2` (giriş→TP1 / TP1→TP2 arası ters FVG / OB sayısı), `pathFirstR` (ilk engelin R uzaklığı), `pathLiq` (yol üstü alınmamış likidite sayısı; 20.11, `pathObstacles`, sinyal anındaki satır mumlarıyla). **Yalnız kayıt: hiçbir kararda kullanılmaz**, hata olursa alanlar `null` kalır ve bot devam eder. Amaç ve değerlendirme: `docs/arastirma/on-kayit.md`.

**Bot sağlığı** (`bot/health.js`, 13.11): günlük özetin sonunda `Sağlık 24s: koşu · OKX hata % · Telegram · ajan karar/hata` satırı; ajan art arda 3
karar hatası, bir turda OKX hata oranı > %20 ya da 24 saatlik koşu sayısı beklenenin yarısının altındaysa `⚠️ Sağlık` mesajı (tür başına 6 saatte
bir). Telegram 429 / geçici hatada en fazla 2 yeniden deneme. Ajan ve momentum durum dosyası (Actions önbelleği) kaybolursa hesap yayınlanan
`docs/agent/*.json`'dan geri kurulur ve bildirilir; momentumu bilerek sıfırlamak için yayın dosyası da kaldırılmalıdır.

**TradingView + Bybit skill'i** (`.claude/skills/tradingview-bybit/SKILL.md`): doğrulanmış telefon/masaüstü menü adları, palet, alarm, Bybit TP/SL ve
trailing stop notları; `CLAUDE.md`'den taşındı (her oturumda değil, yalnız gerektiğinde yüklenir). Günlük: `docs/DURUM.md` (güncel özet + son
girişler), eski girişler `docs/DURUM-arsiv.md`.

**Orkestrasyon skill'i** (`.claude/skills/orkestrasyon/SKILL.md`): Claude oturumlarında iş dağıtımı — ana oturum planlar ve
doğrular; Opus orta–yüksek zorluk (gevşek brief), Sonnet basit–orta (sıkı brief), Haiku büyük veri temizliği (en sıkı brief +
sayım kontrolü). Brief şablonları, yükseltme kuralı ve doğrulama listesi dosyada. Actions'taki ajan modelleri kapsam dışı.

**Ölçüm skill'i** (`.claude/skills/olcum/SKILL.md`, 17.11.2026): her ölçüm / backtest işinden önce yüklenir — sıra (kapanmış fikir
kontrolü → ön kayıt → gerçekçi satır → karar → kayıt), karar tablosu ve üç başvuru dosyası: `references/bulgular.md` (ölçülmüş ve kapanmış
fikirler; `CLAUDE.md`'deki uzun bulgu özeti buraya taşındı), `references/on-kayit-sablonu.md`, `references/tuzaklar.md` (motor ↔ canlı
sapmaları, tasarım hataları, başkasının sonucunu değerlendirme listesi). Kural değişmedi; `CLAUDE.md` 20,2 → 13,7 KB.

**SMC analiz skill'i** (`.claude/skills/smc-analiz/SKILL.md`): "SMC'ye göre analiz et <COIN>" denince coin kontrol listesi
(`docs/egitim/coin-kontrol-listesi.md`) gerçek veriyle sırayla uygulanır; öğrenme modunda önce sorular sorulur. Seviyeleri
`node bot/practice/smc_levels.mjs <COIN>` hesaplar (veri `pratik.yml` extra=COIN): 1G yapı + dealing range, 4H yapı/BOS/OB/FVG,
1H PDH/PDL, PWH/PWL, Asya, EQH/EQL (alındı mı) ve BTC'ye göre SMT ipucu.

**Rejim-Donchian kâğıt kuralı** (`bot/regime/donchian.js`, `REGIME_DONCHIAN=1`, varsayılan kapalı): BTC rejimi
"G↑ · şok↑ devam" iken ilk 30 coinde 4H/1H Donchian 20 kırılımı long (ADX ≥ 25, +DI > −DI), stop 2 ATR, 2 ATR izleyen,
≤ 100 mum, en fazla 6 açık. Lab (30.10, 24 ay): bu hücre ham +0,35 / +0,84R, hedge'li +0,16 / +0,38R (eğitim / doğrulama).
Durum `bot/regime-state.json`, yayın `docs/agent/regime.json`, Telegram bildirimi.

**Ajan aday kaynağı** (`AGENT_SOURCE=measured`, varsayılan `all`): ajanlar yalnız ölçülmüş kenarı olan kural adaylarını görür
(şimdilik rejim-Donchian: BTC "G↑ · şok↑ devam" iken Donchian long; `regimeCandidates`). Aday ve açık pozisyon yoksa Claude
çağrılmaz. `AGENT_MODEL=claude-haiku-5-5` ile çağrılarda sunucu taraflı yedek (`fallbacks`) gönderilmez.

**BTC rejim etiketi** (`src/scan/btcRegime.js`, lab `byRegime` / `byRegimeDir`): her işlem karar anındaki BTC durumuyla
etiketlenir — günlük trend (EMA50 tarafı: G↑/G↓) + son 48 saatte şok (1H tepe–dip ≥ 2 × günlük ATR%; dip sonra geldiyse
şok↓, tepe sonra geldiyse şok↑) ve evre (şok bacağının ≥ %38,2'si geri alındıysa toparlanma / geri çekilme, değilse devam).
Yalnız kapanmış mumlar; amaç "hangi rejimde hangi model" matrisi ve eğitimde seçip doğrulamada test eden rejim seçici.

Lab aileleri `chan_fib_*` (`backtest/lab/channel.js`, kullanıcının kurulumu): yükselen/düşen kanalda (önceki dip + itki başı =
alt çizgi, önceki tepe + itki ucu = üst çizgi; HL/HH, eğim oranı 0,5–2) itki P0→P1'in 0,618 geri çekilmesi × A'nın B'den 1,272
uzantısı kesişimi kanal çizgisinde (≤ 0,6 ATR). `_p0` limit + stop P0 ∓ 0,1 ATR, `_pool` stop ∓ 0,5 ATR, `_sweep` P0 süpürülüp
geri kapanınca piyasa girişi, `_p0_htf` yalnız günlük trend yönünde. TP1 P1 (≥ 1,5R), TP2 üst çizgi / P1 ± 0,236 L. Lab'in
`--fillbar skip` seçeneği (workflow `fillbar`) limit dolum mumunda hedefi saymaz (kötümser; 29.10 motor düzeltmesi).

Lab aileleri `div_*` (`backtest/lab/divergence.js`, 1H/4H/1D): son iki onaylı swing dibi/tepesinde **klasik uyumsuzluk**
(fiyat yeni uç, RSI ≥ 2 puan geride). Tetik `div_rsi_pivot` = ikinci uç onaylanınca, diğerleri = ikinci uçtan önceki son
minör tepe/dip kapanışla kırılınca (MSS, ≤ 20 mum). Stop ikinci uç ∓ 0,2 ATR, TP1 1,5R, TP2 boyun (≥ 2,5R) ya da 3R,
half_be. Varyantlar: `_ext` (ilk uç RSI ≤ 35/≥ 65, ikinci uç 100 mumun ucu), `div_rsimacd_mss` (MACD histogramı da
uyumsuz), `_btc` (BTC günlük rejimi yönünde). RSI trend çizgisi kırılımı ölçülmedi.

Lab aileleri `sweep_mss_fvg*` (`backtest/lab/smc.js`): bir likidite seviyesi (swing tepe/dip, eşit tepe/dip, önceki günün
tepe/dibi) **fitille süpürülür** (kapanış seviyenin bu tarafında), ardından `maxBars` içinde (1H 12, 4H 6) ters yöne
**MSS** (kapanış son minör dip/tepeyi geçer), süpürme→MSS bacağında **FVG** varsa FVG'nin **%50'sine limit** (24 saat),
stop süpürme fitili ∓ 0,1 ATR, TP1 en yakın karşı likidite (**≥ 2R yoksa işlem yok**, ≤ 6R), TP2 sonraki likidite / 4R;
half_be çıkış. Üst dilim eğilimine ters işlemde `sizeMult` 0,5 (R ölçeklenir; `runStrategy`). Varyantlar: `_htf`
(yalnız üst dilim yönünde), `_btc` (yalnız BTC günlük rejimi yönünde; USDT.D verisi olmadığı için vekil), `_1r`
(1R'de yarı + başabaş, kalan likiditeye). Lab `needs: upper` ile coin'in üst TF mumlarını (15m→1H, 1H→4H, 4H→1D) sağlar.

### Denetçi ve araştırmacı ajanlar (`AUDIT=1`)
İki Claude ajanı sistemi gözetler; **hiçbiri kural değiştirmez**, yalnız öneri üretir (Variables'ı kullanıcı değiştirir).
- **Denetçi** (`bot/review`, günlük özet anında, günde bir çağrı): sinyal geçmişi (24s/7g/30g: dolum, stop, erken kâr, ort. R,
  BTC ters giderken R), ajan hesapları, momentum portföyü ve son taramadaki beklenti ile karşılaştırır; durum
  (`ok`/`watch`/`alert`), bulgular ve test edilebilir hipotezler üretir → Telegram "🕵️ Denetçi günlük rapor",
  `docs/agent/review.json`, hipotezler `docs/agent/research-queue.json`. Elle: Actions → scan-and-alert → `force_audit`. Acil hipotezde `backtest.yml mode=research`
  tetiklenir. Küçük örneklemde iddia yok (n < 30 → "izle"). `AUDIT_MODEL` (vars. claude-opus-5-5).
- **Araştırmacı** (`bot/research`, Pazar 06:00 UTC ve istek üzerine): kuyruktaki hipotezleri (boşsa standart komşu-eşik
  seti: erken hedef %1,0/%1,5, kapanış %70/%90, üst TF "ters değil", bıçak eşiği 1,5) canlı 4H düzeninin üstüne tarama
  varyantı olarak koşar (`sweep.mjs --variants --only`), sonucu sıkı ölçütle değerlendirir (confirmed = 4H'de eğitim ve
  doğrulama temelden iyi, hedge'li doğrulama > 0, n ≥ 100) → Telegram "🔬 Araştırmacı raporu", `docs/agent/research.json`;
  kuyruk `done` olur. `RESEARCH_MODEL`. İki ajan bu JSON dosyalarıyla haberleşir; `agent.html`'de "Denetçi" ve
  "Araştırmacı" sekmeleri.
  Plan tutarlılığı (`backtest/plans.js`): sweep/checklist/learn, `plans.json.gz` ile `results.json` aynı koşudan değilse
  (tarih aralığı, TF, bölünme) durur. Plan önbelleği yoksa (7 gün kullanılmayınca silinir) iş akışı planları tam koşuyla
  yeniden üretir ve taramayı da yeniler; git geçmişindeki eski plan dosyası artık kullanılmaz.
- **Sinyal grafiği** (`bot/chart.js`, `SIGNAL_CHART=1`, varsayılan kapalı): her sinyalin ardından Telegram'a PNG grafik —
  son 70 mum, kurulumun kendi çizimleri (detektör `draw`: EW/yapı çizgileri, CHoCH/BOS, OB/FVG/iFVG kutuları, fib ve
  likidite seviyeleri; mum/indikatör işaretleri atlanır), giriş bölgesi, stop, erken kâr, TP1/TP2 (R ile) ve **stop
  çevresi**: açık FVG'ler, alınmamış EQH/EQL ve PDH/PDL/PWH/PWL; stop bir FVG'nin içindeyse, bir likiditeye ≤ 0,3 ATR
  yakınsa ya da hemen ötesinde (≤ 1 ATR) bir havuz varsa ⚠️ notu, havuzun arkasındaysa ✓. Plan kapanınca (TP2 / stop /
  başa baş / süre) aynı grafik dolum ve çıkış işaretleriyle "📈 Sonuç" olarak gelir. Çizimler `state.json`'da saklanır
  (history'ye girmez). PNG başsız Chrome ile (`CHROME_BIN` ya da runner'daki google-chrome); tarayıcı yoksa yalnız metin.
- **Senaryo okları** (`src/scan/scenario.js`): plandan ana (yeşil: bölge → giriş → TP1 → TP2) ve alternatif (kırmızı: stopa
  yakın alınmamış likidite varsa "süpürme → stop", yoksa "tutunmaz → stop → iptal") yol. Telegram grafiğinde (SIGNAL_CHART)
  üstte açıklama paneliyle (kurulum, ana/alternatif, stop uyarıları, "kovalama/limiti bekle"); tarayıcı detayında
  "Senaryo okları" kutusu, coin sayfasında "Senaryo okları" katmanı (odaktaki küme). Oklar tahmin değil, plan senaryosu.
- **Ajan + ölçülmüş kural pozisyonu** (`source: regime_donchian`): hedef yok; ajan hesabı lab kuralını uygular — 2 ATR
  izleyen stop (yalnız kapanmış mumda, yalnız kâr yönüne), en fazla 100 mum; erken kâr uygulanmaz. Telegram açılış
  mesajında "hedef yok, izleyen stop 2 ATR (≈ x), en fazla 100 mum" yazar.
- **Yüzdeler ve kaldıraç tavanı**: sinyal mesajında stop/TP1/TP2'nin girişe uzaklığı (%) ve "Kaldıraç: en fazla Nx"
  (⌊100 ÷ (stop % × 1,5)⌋, 1–20; likidasyon stopun ≥ 1,5 katı uzakta), ajan açılış mesajında stop/TP/likidasyon %'si,
  grafik panelinde stop % ve TP %'leri (`pctFrom`, `maxLeverage` — `bot/telegram.js`).
- **Tarayıcı preseti "Fib kesişimi (yalnız 0,618×1,272)"** (`fib_cluster_618`): kesişimde yalnız itkinin 0,618 geri
  çekilmesi × A'nın 1,272 uzantısı; eski preset "Fib kesişimi (tüm oranlar)" 0,5/0,618/0,786 × 1,272/1,382/1,618'i de gösterir.
- **Fib uyarısında puan eşiği ve grafik**: `FIB_ALERT_MIN_SCORE` (vars. 10) — tarayıcı puanı (preset "yalnız 0,618×1,272")
  bu değerin üstündeki kesişimler; pratikte puan > 10 ≈ fiyat bölgede ("bölgede" mesajı). Mesajda puan ve BTC günlük yön notu
  (bilgi, filtre değil). `SIGNAL_CHART=1` ise tur başına en fazla 3 kurulumun grafiği (itki ve A-B çizgisi, bölge/stop/H1/H2,
  senaryo okları, açıklama paneli).
- **Fib uyarısı "yaklaşıyor" aşaması (10.11)**: puan eşiği artık yalnız "bölgede" mesajına uygulanır; "📐⏳ yaklaşıyor"
  mesajı fiyat bölgeye `FIB_ALERT_NEAR_ATR` (vars. 4) × ATR içine girdiğinde gelir ve "alarm kur / limit + stop'u önceden gir"
  hatırlatması taşır. (Önceden eşik, uzakta puan düşük olduğu için bu mesajı fiilen kapatıyordu.)
- **Tarayıcıda fib kesişimi planı (11.11)**: en iyi küme tek bir 0,618×1,272 kesişimiyse takip, check list ve senaryo okları
  detektörün planını kullanır (giriş = kesişim, stop = detektör stopu, TP1/TP2 = H1/H2; `buildPlan(..., { fibPlan: true })`).
  Önceden botun genel planı (bölge kenarı + dar stop, TP1 = 1,5R) kullanılıyordu; grafikteki H1 geçilmeden "fiyat TP1 ötesinde"
  denebiliyordu (BNB 15m 11.11). Bot (Telegram sinyalleri) değişmedi.
- **API kredi uyarısı** (`bot/agent/manager.js` `apiHealth`/`creditAlert`): Claude çağrısı "credit balance is too low"
  (faturalama/kota) hatası verirse Telegram'a "⚠️ Anthropic API kredisi bitti" (24 saatte en fazla bir); kredi gelip
  ilk başarılı çağrıda "✅ yeniden çalışıyor". Sinyal botu, momentum ve rejim kuralı API kullanmaz, etkilenmez.
- **Haftalık sinyal kalitesi** (`bot/review/periods.js`, `WEEKLY_REPORT=1` varsayılan açık, Pazartesi özet saatinde):
  son 7 günün sinyalleri bugünkü sonuçlarıyla (sayı, günlük sıklık, dolum, kapanan, kazanma, ort./toplam R, long/short,
  en iyi/kötü) + önceki hafta + içinde bulunulan ayar dönemi → Telegram "📊 Haftalık sinyal raporu". Her yeni sinyal
  `cfg` alanında canlı ayar etiketini taşır (ör. `4H · bıçak · limit · hs yok · erken %1.2/80 · üst TF with`); etiket
  değişince `periodReport` yeni dönem açar, böylece her Variables değişikliğinin sıklık/kalite etkisi ayrı görülür.
  30.10 öncesi dönemler (P1–P5) sinyal alanlarından çıkarıldı.
Genel kurallar: en iyi küme puanı ≥ `MIN_SCORE` (70) ve **MTF uyumu** (`REQUIRE_MTF=1`: en az iki zaman dilimi aynı yön),
stop bölge kenarının ötesinde, TP2 için R:R ≥ `MIN_RR` (2), fiyat bölgeye en fazla 3 ATR uzakta, risk fiyatın ≤ %5'i,
aynı sembol+yön+TF 6 saat içinde tekrar gönderilmez. Tur başına en fazla `MAX_EVAL` (8) aday değerlendirilir,
en fazla `MAX_ALERTS` (3) mesaj gönderilir. **Sinyal botunda Claude varsayılan olarak kapalıdır** (`SEND_CLAUDE=0`):
250 planlık örneklemde Claude'un take/wait ayrımı kural motoruna göre fark yaratmadı; Claude yalnızca ajanda çalışır.
Kapalıyken karar kural motorundandır (güven: MTF + ADX yön uyumu varsa "orta", yoksa "düşük"; gerekçe = aynı bölgedeki
yapılar + trend özeti) ve mesaj başlığında "(kural motoru)" yazar. `SEND_CLAUDE=1` ile Claude değerlendirmesi açılır:
`SEND_WAIT` (vars. `high`) `take` her zaman, `wait` yalnız yüksek güvenle gönderilir (`medium`: orta+yüksek, `none`:
yalnız take); Claude'un önerdiği seviyeler kurallara uymazsa kural motorunun seviyeleri kullanılır ve mesajda belirtilir.
**Otomatik emir yoktur; sadece bildirim.**

### Kurulum (bir kez)
1. Repo → **Settings → Secrets and variables → Actions → Secrets**:
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (crypto-scanner'daki bot kullanılabilir)
   - `ANTHROPIC_API_KEY` (ajan için; sinyal botu `SEND_CLAUDE=1` değilse kullanmaz)
   - `ACCOUNT_USDT` (isteğe bağlı; pozisyon büyüklüğü hesabı için hesap tutarı)
2. İsteğe bağlı **Variables**: `SCAN_TFS` (vars. `15m,1H,4H`), `TOP_N` (100), `MIN_SCORE` (50), `MIN_RR` (2),
   `REQUIRE_MTF` (1), `RISK_PCT` (1), `MAX_RISK_PCT` (5), `MAX_EVAL` (8), `MAX_ALERTS` (3), `SEND_CLAUDE` (0), `SEND_WAIT` (high), `COOLDOWN_H` (6), `SUMMARY_HOUR_UTC` (6).
3. **Actions** sekmesinde `scan-and-alert` workflow'unu bir kez **Run workflow** ile elle başlat (önce `dry` işaretli
   deneyip logda mesajları görebilirsin). Sonra her 15 dakikada kendi koşar (GitHub cron'u birkaç dakika geciktirebilir).

Durum dosyası (`bot/state.json`) çalıştırmalar arasında Actions cache ile taşınır; repo'ya commit edilmez.

### Sinyal geçmişi
Gönderilen her setup ve takip sonucu `docs/signals/history.json`'a yazılır (her koşuda commit) ve **`signals.html`**'de
görünür: kaçı giriş bölgesine geldi, kaçı TP1/TP2 gördü, kaçı stop oldu / süresi doldu / kaçtı; TF, yön, karar, güven ve
aya göre kırılım; filtrelenebilir tam liste. Gerçekleşen R varsayımı backtest ile aynı (TP1'de yarı, başabaş stop).
Durum önbelleği kaybolursa geçmişte açık kalan kayıtlar her turda sessizce yeniden takibe alınır (`orphan: true`).

**Canlı-backtest eşleştirme** (`backtest/replay.mjs`, Actions → backtest → `mode=replay`): her geçmiş kaydını aynı
seviyelerle gerçek mumlarda (1) canlı takip koduyla (`trackPlan`, 24 saat süre dolumu dahil) ve (2) backtest motoruyla
yeniden oynatır → `docs/backtest/replay.json` (rejim/yön/TF kırılımı, kayıt→takip durum çiftleri, uyuşmayanlar).
Kayıt ≠ takip → canlı takip/veri sorunu; takip ≠ motor → kural farkı. Ücret/kayma varsayılan 0 (canlı R komisyonsuz).

### GitHub cron güvenilirliği
GitHub'ın zamanlayıcısı "elinden geleni yapar": yoğun saatlerde dakikalarca gecikebilir, bazı tetiklemeler hiç
düşmeyebilir ve yeni eklenen bir workflow'un ilk zamanlanmış koşusu saatler sürebilir. Bildirim botu için genelde
yeterlidir; daha düzenli istiyorsan ücretsiz bir dış zamanlayıcı (ör. **cron-job.org**) her 15 dakikada workflow'u
elle tetikleyebilir:

- URL: `https://api.github.com/repos/mugiatama34/crypto_technical_analysis/actions/workflows/scan.yml/dispatches`
- Yöntem: `POST`, gövde: `{"ref":"claude/awesome-heisenberg-mmuyod"}`
- Başlıklar: `Authorization: Bearer <GitHub fine-grained PAT, bu repo için Actions: Read and write>`,
  `Accept: application/vnd.github+json`, `Content-Type: application/json`

İki tetikleme çakışırsa `concurrency` grubu sayesinde ikincisi birincinin bitmesini bekler; durum dosyası bozulmaz.

### Yerel deneme
```bash
DRY=1 node bot/run.mjs                 # OKX'ten çeker, Telegram/Claude'a gitmez, mesajları konsola yazar
FIXTURE=1 DRY=1 node bot/run.mjs       # sentetik veriyle
```

### Maliyet
Claude yalnızca kural filtresini geçen adaylar için çağrılır (tur başına en fazla `MAX_ALERTS`); çağrı başına
birkaç bin token. Sessiz piyasada çoğu tur sıfır çağrı yapar.

## Sabah piyasa özeti (`bot/brief/`, `.github/workflows/brief.yml`)
Her sabah **06:00 Europe/Berlin** Telegram'a kısa bir **harita** (tahmin değil): ₿ BTC (ETH satırıyla) ve 🟡 altın (ons, $).
Varlık başına ~10 satır + seviyeleri çizili günlük grafik (PNG; alt yazı 1000 karakteri aşarsa grafik + ayrı metin). Pazartesi
ayrıca **haftalık** sürüm (haftalık mumlar, haftalık kapanış koşulları, geçen haftanın özeti). Tamamen kodla üretilir; model /
API çağrısı yok. Veri OKX (anahtarsız): BTC/ETH-USDT-SWAP ve altın **XAU-USDT-SWAP** (OKX altın sürekli vadelisi; 7/24 işlem
görür, spot altın hafta sonu kapalı olduğundan altın için Cumartesi / Pazar (UTC) günlük mumları atılır).
- **Bayrak:** Variables `MARKET_BRIEF=1` (varsayılan kapalı). Cron 04:00 ve 05:00 UTC; betik Berlin saati 06:00–11:59 ve o gün
  gönderilmemişse gönderir (yaz / kış saati ve cron gecikmesi). Durum `docs/brief/state.json` (son gönderim günü + İzle koşulları).
  Elle: `force` (bayrak / saat / çift gönderim korumasını aşar, günlük), `weekly` (haftalık sürümü şimdi gönderir).
- **Yön:** `src/scan/regime.js` horizonTrend — kapanış EMA50 üstünde, EMA50 son 10 mumda yükselmiş ve ADX ≥ 20 ile +DI > −DI
  ise YUKARI, üçü de tersiyse AŞAĞI, aksi YATAY; "kaç gündür" = aynı sonucun sürdüğü kapanmış mum sayısı (altında işlem günü).
- **Beklenen oynama:** ±ATR14 / 2 (ortalama gün / hafta aralığının yarısı).
- **Seviyeler:** fiyatın üstünde / altında en yakın 2 direnç + 2 destek; adaylar dünün (altında Pazartesi: Cuma'nın) tepe / dibi,
  geçen haftanın ve geçen ayın tepe / dibi, son 180 günün belirgin dönüş noktaları (±5 mumun en ucu, karşı uçtan ≥ 1 ATR; tarihli
  ad), yuvarlak sayılar (≤ 2 ATR'lik 1 / 2,5 / 5 × 10ⁿ adımı). 0,25 ATR içindeki adaylar tek bölge (genişlik ≤ 0,5 ATR), en fazla
  2 neden. Gösterge türevi seviye yok. Haftalıkta haftalık mumlar, dönüş noktası ±3 hafta / 2 yıl.
- **"Bu bölge" ↔ aralık:** geriye doğru kapanışların (bugünkü fiyat dahil) yayılımı ≤ 3 ATR kaldığı sürece pencere büyür; ≥ 10 gün
  ise **salınım** satırı ("3 haftadır X–Y arasında"). Değilse pencerenin gerisinde bugünkü fiyatı aralığında içeren en yakın gün
  aranır: ≥ 20 gün önceyse **bu bölge** satırı (o gün + sonraki 7 günde değişim, tek örnek); hiç yoksa "veride görülmedi"; ikisi
  de değilse son 20 günün aralığı ve fiyatın konumu. Haftalıkta 2 ATR / 6 hafta / 12 hafta / sonraki 4 hafta. (Son 1 yılda
  günlük BTC: salınım %85, bu bölge %14 gün.)
- **İzle / ↩️:** en yakın desteğin altında / direncin üstünde günlük kapanış → bir sonraki seviye. Ertesi sabah bu koşullar
  "geldi / gelmedi (fitil …)" diye raporlanır (önceki mesaj yoksa satır yok). Haftalık özet geçen haftanın başında aynı kuralla
  çizilecek seviyeleri geçen haftanın mumuyla değerlendirir (tuttu / kırıldı).
- **ETH:** günlük yönü BTC ile aynı ve dünkü getiri farkı < 2 puan → tek satır; aksi 1 destek + 1 dirençle 3 satır.
- **Altın gönderilmez:** Berlin Cumartesi / Pazar, 25 Aralık, 1 Ocak ya da son 1 saatlik mum 6 saatten eskiyse.

```bash
node bot/brief/run.mjs --dry --out /tmp/brief [--weekly] [--now 2026-11-16T05:00:00Z]   # göndermez; .txt + .png yazar
```

## Kâğıt-işlem ajanı (`bot/agent/`, `agent.html`)
Her 15 dakikalık koşuda, sinyal botunun yanında iki sanal hesap işlem yapar (**temkinli**: maks 10x, marjin ≤ %40
özsermaye, ≤ 3 pozisyon · **agresif**: maks 20x, ≤ %60, ≤ 5 pozisyon; ikisi de 300 USDT ile başlar). Claude portföy
yöneticisi olarak hesabı, açık pozisyonları (gerçekleşmemiş K/Z, likidasyon uzaklığı), kural motorunun adaylarını, son
işlemlerini ve derslerini görür; **giriş büyüklüğü, kaldıraç, piyasa/limit, stop ve hedefleri kendisi seçer**; kod yalnızca
sert sınırları uygular (aşan istek kırpılır, günlük kayıp %15'i geçince o gün yeni pozisyon açılmaz).
- Simülasyon: izole marjin, likidasyon fiyatı = giriş × (1 ∓ (1/kaldıraç − %0,5)), komisyon %0,05/taraf, kayma %0,05,
  TP1'de yarı kapanış + başabaş stop, aynı mumda kötü olan önce, 24 saatte dolmayan limit düşer. Funding yok.
  İşlem kârı (pnl, R) açılış + kapanış komisyonları düşülmüş nettir; kısmi kapanışta marjin kalan miktara oranla iade
  edilir (24.10.2026 düzeltmesi: önceki sürüm TP1 sonrası kapanışta marjinin çeyreğini iade etmiyordu, hesaplar onarıldı).
- Öğrenme: her kapanan işlemde kısa **yansıma** (ders) yazılır; her 20 kapanan işlemde ya da 7 günde bir **gözden geçirme**
  dersleri süzer (≤ 10) ve parametreleri (risk iştahı, kaldıraç aralığı, marjin/işlem, kaçınılan TF/detektör) sınır içinde
  günceller. Hafıza sonraki her karara girer; sayfada parametre geçmişi görünür.
- Telegram: `🤖 Ajan [profil]` başlığıyla açılış, dolum, kapanış/likidasyon, gözden geçirme ve günlük özet.
- Sayfa: **`agent.html`** (`docs/agent/<profil>.json`, her koşuda değişince commit edilir).
- Ayarlar (Variables): `AGENT` (1/0), `AGENT_MODEL` (vars. `claude-opus-5-5`; `claude-sonnet-5-5` yarı maliyet),
  `AGENT_EVERY_MIN` (15; karar sıklığı — pozisyon takibi her koşuda), `AGENT_MIN_SCORE` (60; ajanın aday eşiği, MTF zorunlu değil).
- Maliyet: profil başına koşuda 1 karar çağrısı (yalnız aday ya da pozisyon varsa) ≈ 5–8k token; Opus ile günde ≈ 5–8 $,
  Sonnet ile yarısı; `AGENT_EVERY_MIN=60` ile dörtte biri.

## Backtest
`backtest/` walk-forward simülasyon: her adımda yalnızca o ana kadarki mumlarla detektörler + plan çıkarma koşar
(`bot/plan.js` ile aynı kurallar), plan ileriye simüle edilir. Dolum kuralları: limit giriş bölge kenarından, piyasa giriş
(fiyat bölgedeyken) sonraki mumun açılışından + kayma; TP1'de yarısı kapanır ve stop başabaşa çekilir; aynı mumda stop ve
hedef varsa stop sayılır; komisyon iki taraf; 24 saatte dolmayan plan düşer; dolumdan sonra en fazla 200 mum.

- **Çalıştırma:** Actions → **backtest** → Run workflow (ay, coin sayısı, TF'ler, komisyon, kayma, Claude örneklem sayısı).
  Veri OKX `history-candles` ile çekilir ve Actions cache'te saklanır; rapor `docs/backtest/results.json` olarak dala
  commit edilir ve **`backtest.html`** sayfasında görüntülenir.
- **Claude örneklemi:** `claude_sample` > 0 verilirse rastgele N plan Claude'a yorumlatılır (`ANTHROPIC_API_KEY` secret'ı),
  take / wait / skip gruplarının gerçek sonucu kıyaslanır (≈ 4 sent / plan).
- **Parametre taraması:** `backtest/sweep.mjs` son koşunun planlarını farklı stop (+0,3/0,6/1,0 ATR), hedef şeması
  (TP1 yarı + başabaş, başabaşsız, tek hedef 2R/3R, ATR izleyen stop), giriş tipi, trend filtresi (ADX, EMA200),
  puan eşiği, TF alt kümesi, grup dışlama/zorunluluk ve MTF vekiliyle yeniden simüle eder; eğitim diliminde en iyi
  4 tek değişikliğin birleşimlerini de dener. Rapor **`sweep.html`** (`docs/backtest/sweep.json`). Workflow'da
  `mode: sweep` yalnız taramayı koşar (son planlar Actions cache'ten), `full` önce yeniden koşar.
- **Dolum mumunda hedef sırası** (`fillBarTp`, 29.10): limit dolum mumunda hedef/stop görüldüyse motor varsayılan olarak
  "önce dolum" sayar (`count`, iyimser); `lower` dolum mumunun alt TF mumlarıyla (4H → 1H) sırayı çözer (`fillOrder`,
  `bot/plan.js`), `skip` hiç saymaz. Canlı 4H düzeni 1H sırasıyla +0,03R (iyimser +0,09R). Sweep'te "· sıra 1H" satırları
  erken hedef mesafesini (0,5R–1,5R, %80/%50) gerçek sırayla karşılaştırır. Bot da takipte aynı 4H mumdaki dolum + hedef/stop
  sırasını 15m mumlarla çözer (`trackPlan` `opts.lower`, sonuç `fillRes` olarak plana yazılır); aynı turdaki olaylar tek
  Telegram mesajında gelir.
- **Yön yığılması sınırı** (sweep, `cap: true` satırları): coin'ler arası portföy filtresi — `maxOpenSameDir` (karar anında
  aynı yönde açık/bekleyen işlem tavanı 3/5/10) ve `maxNewSameDir` (aynı mum kapanışında aynı yönde ≤ 1/2 yeni sinyal, puanı
  yüksek önce); canlı 4H düzeni ve eski 1H+4H düzeni üstüne. `stack` tanısı: aynı yönde eşzamanlı açık p50/p90/max ve en kötü
  7 günlük R toplamı (`capTrades`, `stackOf`). Neden: 21–24.10 canlıda 558 sinyalin 509'u long'du (tek bahis ~400 kez).
- **Öğrenilen puan:** `backtest/learn.mjs` planları özelliklere çevirir (hangi detektör/grup var, sinyal sayısı, puan,
  risk %, TF, yön, giriş tipi, ADX kovası ve yön uyumu, EMA200 tarafı, üst TF uyumu, saat dilimi) ve L2 cezalı lojistik
  regresyonla "R > 0" olasılığını öğrenir (eğitim ilk 2/3). Rapor `backtest.html` → "Öğrenilen puan": doğrulama
  desilleri ve katsayılar. Kabul koşulu (doğrulamada en üst %20: ort. R > 0, PF > 1,1, n ≥ 100) sağlanırsa
  `src/scan/learned.json` yazılır ve bot adayları bu olasılıkla da süzer (`MODEL_MIN_PROB`: 0 kapatır, boş = modelin eşiği).
- **Strateji laboratuvarı:** tarama ve öğrenilen puan aynı giriş-çıkış iskeletini (bölge kenarı giriş, dar stop, sabit
  R hedef) paylaştığı için `backtest/lab/` farklı aileleri aynı simülasyon ve raporla yan yana koşar: `donchian`
  (20 bar kırılımı + ADX ≥ 25 yön uyumu, 2 ATR stop, 2 ATR izleyen stop; 1H/4H), `meanrev` (EMA20'den ≥ 2 ATR sapma,
  EMA200 yönünde, hedef EMA20; 1H/4H), `sweep_reclaim` (o ana kadarki onaylı pivotlardan eşit dip/tepe süpürülüp kapanışla
  geri alınırsa; stop fitil ötesi, TP1 karşı eşit seviye ya da 2R, TP2 3R; 15m/1H/4H) ve kontrol grubu `engine_wide`
  (mevcut motor puan ≥ 60 + ADX ≥ 25, ama 2 ATR stop ve izleyen çıkış). 2. tur (1. turda 4H ve long kesitleri pozitif
  çıkınca): `donchian_4h_long` (yalnız 4H long, EMA200 üstü), `donchian_4h_long_htf` (+ günlük EMA50 üstü; 1D mumlar
  ayrıca çekilir), `meanrev_long`, `engine_wide_4h`; `sweep_reclaim` 15m'den çıkarıldı (PF 0,57). Kırılımlar (TF, yön,
  TF × yön, ay) eğitim/doğrulama ayrı raporlanır. 3. tur: `engine_wide_4h_long` ve `meanrev_4h_long` (2. turda
  4H long kesitleri doğrulamada pozitif, short negatifti; `donchian_4h_long` ise eğitim +0,89R → doğrulama −0,02R ile
  aşırı uyum çıktı). **Elliott diyagonalleri** (`backtest/lab/diagonal.js`, ders
  "Diyagonaller"): `ending_diagonal` (trend sonunda kural motorunun geçerli saydığı daralan kama; 5. dalga 1-3 çizgisinin
  dışına fitil atıp gövde kamanın içine kapanınca ters yönde piyasa girişi; stop 5. dalga ucu + 0,2 ATR; TP1 diyagonal
  başı, TP2 başın ötesi; TP1 ≥ 2R şartı) ve `leading_diagonal` (uzun trend ucunda başlayan diyagonal tamamlanınca
  2. dalganın %61,8'ine 5 gün geçerli limit; stop diyagonal başının ötesi; TP1 1. dalga tepesi, TP2 giriş + 1,618 × (1);
  TP2 ≥ 2R); **Ders 2 (Zigzag ve flat)** `backtest/lab/corrections.js`: `zigzag_c` ((1) itkisinden sonra zigzag; C ≈ A
  (0,8–1,7) ve (1)'in 0,5–0,886 düzeltmesinde; dönüş mumuyla giriş; stop 0,786 ile C ucunun ötesi; TP1 (1) ucu ≥ 2R;
  TP2 C + 1,618 × (1)) ve `expanded_flat_c` (B (3)'ün ucunu geçer, C A ucunu kırar, mum A ucunun bu tarafına geri kapanır;
  stop C ucu ötesi; TP1 B ucu ≥ 2R; TP2 C + (3) boyu); iki yön, 1H/4H; ZigZag seri başına bir kez, `pivotsAsOf` ile
  yalnız o ana kadar onaylı pivotlar (hızlı, geleceğe bakmaz). Tarayıcıda EW zigzag / EW flat sayımları (C oluşurken)
  aynı seviyeleri Giriş/Stop/H1/H2 çizgileri ve not olarak gösterir. Koşu: `mode: lab, months: 24, tfs: 1H,4H,
  strategies: zigzag_c,expanded_flat_c`. İlk sonuç (24 ay): `zigzag_c` başa baş (doğr. −0,01R; hedge'li −0,10R),
  `expanded_flat_c` zararda (doğr. −0,30R, %80 stop). Varyantlar: `zigzag_c_1h_short` (tek tutarlı kesit, sonradan
  seçildiği için ayrı test) ve `expanded_flat_c_wide` (stop C ucu ∓ 1 ATR). `ending_diagonal_wide` stop tamponu 1 ATR (3. turda 0,2 ATR tamponla 55 işlemin 47'si stop oldu). Dersin
  15m PO3 tetiği modellenmez; throw-over mumunun kapanışı tetiktir. Girişler sinyal mumundan sonraki açılıştan
  (piyasa + kayma); aynı coinde işlem sürerken yeni sinyal alınmaz. Kabul: doğrulamada ort. R > 0, PF > 1,1, n ≥ 100 →
  raporda "aday"; 5. turdan itibaren sıkı ölçüt: eğitimde de ort. R > 0 **ve** doğrulamadan en iyi ay çıkarılınca ort. R > 0
  ("sağlam"); yalnız doğrulama ölçütünü tutan aile "zayıf" (12 ay 4H koşusunda dört long ailesi doğrulamada pozitif ama
  eğitimde sıfır/eksiydi: kazanç Ağustos–Eylül yükselişinden geliyordu). Rejim filtreli aileler (`*_btc`): yalnız BTC
  günlük kapanışı günlük EMA50 üstündeyken long (`withBtcRegime`, karar anında bilinir; rejim `src/scan/regime.js`).
  6. tur, **kesitsel momentum** (`backtest/lab/xsmom.js`, portföy düzeyi, 1D): her pazar kapanışında coinler son 28
  (ya da 14) günlük getiriye göre sıralanır, en güçlü 5'i (getirisi > 0) ertesi açılışta long; listede kalan tutulur,
  düşen çıkar; koruma 3 ATR izleyen stop. Varyantlar: `xsmom_l28_k5`, `xsmom_l14_k5`, `xsmom_l28_k5_btc` (BTC rejimi),
  `xsmom_l28_k5_ls` (+ en zayıf 5 short). Raporda portföy getirisi BTC ve eşit ağırlık al-tut ile kıyaslanır.
  Çalıştırma: `mode: lab, months: 24, tfs: 1D`. **Dönem evreni** (`universe: 150`): bugünün ilk 150 coini havuz olur,
  her yeniden dengelemede o tarihteki 30 günlük USDT hacmine göre ilk `top` (50) seçilir; "bugün ilk 50'de olan =
  geçmişte yükselmiş" yanlılığını azaltır (listeden kalkmış coinler yine yoktur). 7. turdan itibaren sıkı aday,
  eğitimden de en iyi ay çıkarılınca pozitif kalmalıdır. 8. tur: fonlama maliyeti (`--funding 0.01`, 8 saatte %0,01,
  ihtiyatlı olarak iki yöne de) ve `xsmom_l28_k5_short` (yalnız en zayıf 5 short). Workflow'da `mode: lab`; rapor **`lab.html`** (`docs/backtest/lab.json`). Yeni aile eklemek için
  `backtest/lab/strategies.js`'e `{ id, label, tfs, exit, prepare, signal }` nesnesi eklenir.
- **Yerel:** `node backtest/run.mjs --months 6 --top 50 --tfs 15m,1H,4H` (OKX erişimi gerekir); `--fixture` sentetik veri;
  `node backtest/sweep.mjs --fixture --in <plans klasörü>`; `node backtest/lab/run.mjs --fixture --top 6`; `--tfs 4H` yalnız o TF'leri çeker/koşar (workflow `tfs` girdisi; 4H
  motoru 600 mumluk pencere istediği için 4H kanıtı 12 ayla koşulmalı: `months: 12, tfs: 4H`).
- **Sınırlar:** evren bugünkü hacim sıralamasıdır (sağ kalanlık yanlılığı); 15m geçmişi OKX'in verdiği kadardır (~3 ay);
  bot'taki MTF uyumu backtest'te uygulanmaz (her TF bağımsız); dönemin son 1/3'ü doğrulama olarak ayrı raporlanır,
  ağırlıklar yalnızca ilk 2/3'e bakılarak ayarlanmalıdır.

## GitHub Pages'i açma (bir kez)
1. Repo → **Settings → Pages**.
2. **Source:** "Deploy from a branch"; **Branch:** `main`, klasör `/ (root)` → Save.
3. Birkaç dakika sonra `https://mugiatama34.github.io/crypto_technical_analysis/` yayında olur.
   (Başka bir dalı yayınlamak istersen branch seçiminde onu seç.)

## Yerel çalıştırma
Herhangi bir statik sunucu yeter (ES module'ler `file://` ile çalışmaz):
```bash
python3 -m http.server 8000
# http://localhost:8000/index.html
# OKX'e erişimin olmayan ortamda sentetik veri: http://localhost:8000/index.html?fixture=1
```

## Testler
```bash
node --test tests/*.test.js
```
Her detektör için elle kurgulanmış mum serileri (bilinen FVG, OB, eşit tepe süpürmesi, Gartley oranları,
OBO, wedge, spring…), rastgele yürüyüşte hata vermeme testi ve fixture sağlayıcıyla uçtan uca tarama testi.

## Dosya yapısı
```
index.html                 sayfa
src/ui/                    app.js (akış), chart.js (Lightweight Charts çizimi), screenshot.js, settings.js, styles.css
src/data/okx.js            OKX istemcisi (hız sınırı, retry, sayfalama)  ·  fixture.js (sentetik veri)
src/data/indicators.js     EMA/SMA/RSI/MACD/BB/Keltner/Donchian/Stoch/ADX/OBV/VWAP/Supertrend/Ichimoku/hacim profili
src/core/zigzag.js         ATR tabanlı swing noktaları  ·  signal.js  Signal tipi
src/detectors/*.js         detektörler (yukarıdaki tablo)
src/scan/                  context.js (ortak ön hesap), registry.js, scoring.js (confluence), scanner.js, presets.js,
                           wave3.js / triangle.js / zone.js (Elliott dalga-3 ve üçgen tarayıcıları)
src/ew/                    Elliott Wave kural motoru (kalıplar, kurallar, F&P / Neely / Kurs setleri)
lib/                       lightweight-charts 5.2.1 (Apache-2.0)
bot/                       run.mjs (cron akışı), plan.js (plan/takip), brain.js (Claude), telegram.js
bot/agent/                 profiles.js (sert sınırlar), account.js (kâğıt hesap), manager.js (Claude), run.js (akış)
agent.html                 ajan sayfası (docs/agent/*.json)
backtest/                  data.js, engine.js, report.js, run.mjs, brain-sample.mjs, sweep.mjs, features.js + learn.mjs (öğrenilen puan), lab/ (strateji laboratuvarı)
signals.html               sinyal geçmişi ve istatistik (docs/signals/history.json)
sweep.html                 parametre taraması sayfası (docs/backtest/sweep.json)
lab.html                   strateji laboratuvarı sayfası (docs/backtest/lab.json)
backtest.html              rapor sayfası (docs/backtest/results.json)
tests/                     node --test
```

## Kaynaklar ve lisans
MIT. Elliott Wave kural motoru, dalga-3 / üçgen tarayıcıları ve OKX istemcisi
[klonnist/ew-setup-scanner](https://github.com/klonnist/ew-setup-scanner) (MIT) kopyasından alınmıştır
(`LICENSE-ew-scanner`). Grafik: [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/).

### Ajanda piyasa okuması ve BTC trend adayı
Ajan her karar turunda BTC okumasını (günlük/4H/1H eğilim, ADX, 4s/24s getiri) ve hesabın yön istatistiğini
(long/short ort. R, **BTC ters giderken long'ların ort. R'si**) görür. BTC 4H eğilimi ile günlük rejim aynı yöndeyse adaylara
`source: btc_trend` ile BTC'nin kendisi eklenir (stop 2 ATR, hedef yok, izleyerek yönetilir). Sistem talimatı:
BTC 4H düşüşteyken altcoin long'a, yükselişteyken altcoin short'a şüpheyle bak; BTC trend takibi laboratuvarda henüz
doğrulanmadı, küçük marjinle dene. `agent.html`'de "BTC trend" etiketi. Laboratuvarda `btc_tsmom_1h` / `btc_tsmom_4h`
(yalnız BTC ve ETH; EMA50 tarafı + eğim + ADX ≥ 20 + Donchian 20, 2 ATR izleyen) aynı sıkı ölçütle test edilir:
`mode: lab, months: 24, tfs: 1H,4H, strategies: btc_tsmom_1h,btc_tsmom_4h` (`strategies` girdisi boşsa tüm aileler koşar;
1H'te 50 coinin tüm aileleri saatler sürer). Sonuç (24 ay): 1H doğrulama −0,17R PF 0,71, 4H −0,15R PF 0,76, eğitimde
başa baş → BTC'nin saatlik/4H yönü bu kuralla öngörülemiyor; ajana BTC trend adayı yalnız 4H eğilimi ile günlük rejim
aynı yöndeyken sunulur.

### Ajanda BTC hedge seçeneği
Ajan `open` eyleminde `hedge: true` diyebilir: aynı anda eşit nominalde **ters BTC bacağı** açılır (aynı marjin ve
kaldıraç, stop likidasyonun %90 içinde, hedef yok, `hedgeOf` ile ana pozisyona bağlı). Ana pozisyon kapanınca bacak aynı
turda piyasa fiyatından kapanır; limit emirlerde bacak dolumda açılır. Hedge bacakları pozisyon sayısına girmez; marjin
sınırı ana + bacak toplamına uygulanır. Sistem talimatı laboratuvar bulgusunu söyler (4H kurulumlarının kazancı BTC'nin
yönüydü); hedge'leyip hedge'lememek Claude'un kararıdır. `agent.html`'de "hedge'li" / "hedge bacağı" etiketleri.

## Momentum kâğıt portföyü (`bot/momentum/`, `momentum.html`)

Laboratuvarda dönem evreniyle sıkı ölçütü geçen tek aile kesitsel momentumdu (28 günlük getiri; en güçlü 5 long + en
zayıf 5 short; asıl tutarlı ayak short). Geçmiş test sağ kalanlık yanlılığını tamamen temizleyemediği için asıl kanıt
ileriye dönük kâğıt testidir. Repo → Settings → Variables: `MOMENTUM=1` ile açılır (`MOMENTUM_VARIANT`: `ls` vars.,
`short`, `long`).

- Seçim kuralı laboratuvarla aynı fonksiyondur (`backtest/lab/xsmom.js`: `momentumAt` + `selectAt`).
- Her pazartesi 00:00 UTC'den sonraki ilk turda evren: 24 saatlik hacimde ilk 80 coinden o anki 30 günlük hacme göre
  ilk 50 (laboratuvarın `pitN` kuralı). Çıkan kapanır, giren açılır (o anki fiyat + kayma). Sanal 300 USDT.
- **Eşit risk boyutlama:** her pozisyon stop'a kadar özsermayenin %2'sini riske eder: nominal = %2 × özsermaye ÷ stop
  uzaklığı, üst sınır özsermaye / slot (laboratuvarın R ölçüsüyle tutarlı). Örn. stop %25 uzaktaysa 24 USDT, %160
  uzaktaysa ~4 USDT. Listede kalan pozisyon her yeniden dengelemede hedefe çekilir (sapma ≥ %20 ise; azaltılan kısmın
  K/Z'si gerçekleşir). İlk sürüm eşit nominal (60 USDT) açmıştı; bu pozisyonlar ilk yeniden dengelemede uyarlanır.
- Her turda: 3 ATR izleyen stop (kapanmış günlük mumla güncellenir), fonlama tahakkuku (8 saatte %0,01).
- Telegram: başlangıç, haftalık yeniden dengeleme (giren/çıkan), stop olan pozisyonlar, günlük özete portföy satırı.
- Durum `bot/momentum-state.json` (Actions cache), sayfa verisi `docs/agent/momentum.json`; sayfa **`momentum.html`**
  (özsermaye eğrisi, BTC al-tut kıyası, açık pozisyonlar, yeniden dengelemeler, işlemler).
- Açıldığı ilk turda hemen bir yeniden dengeleme yapar (hafta ortasında başlayabilir).
- **BTC hedge (piyasa-nötr):** `MOMENTUM_HEDGE=1` ile alt pozisyonların net maruziyetine eşit **ters BTC bacağı**
  tutulur (stop yok, fonlama işler); her yeniden dengelemede ve bir alt stop olduğunda hedefe çekilir. `MOMENTUM_RANK=rel`
  ile birlikte laboratuvarda hedge'li kesitlerin tamamında pozitif kalan tek aile (`xsmom_l28_k5_short_rel`) canlıya
  taşınmış olur. Sayfada "alt net maruziyet" ve hedge satırı görünür.
- **Sinyal sayfası (`signals.html`, 11.11)**: en üstte "Şu an açık" kartları (bekleyen/aktif, OKX canlı fiyat 60 sn'de bir: girişe uzaklık
  ya da gerçekleşmemiş R; 24.10 öncesi ya da 7 günden eski takip dışı açık kayıtlar ayrı katlanır), Bybit tarzı **R takvimi**
  (kapanış gününe göre günlük ΣR, hafta ve ay toplamı, artı/eksi gün; "Canlı düzen"/"Tümü"), son 20 kapanan, istatistik
  kırılımları ve tüm sinyaller "Arşiv"de katlı. Yardımcılar `src/ui/signals-lib.js` (test: `tests/signals-lib.test.js`).
- **Sinyal sayfası: Kural kitabı + Analiz yöntemleri (13.11)**: katlanır kural kitabı (etkin kural `review.json`'dan) ve sinyal
  adlarını 12 analiz ailesine eşleyen performans tablosu (`familyOf`/`familyStats`; kırılım BTC günlük yönü / long-short / ay).
- **Ajan kaynağı `AGENT_SOURCE=signals` (13.11)**: ajanlar Telegram'ın canlı kurallarının tümünden geçen planları (yalnız açık
  TF'ler, puan eşiği, MTF, hafta sonu yok, yalnız limit, üst TF yönü; long + short; bekleme süresi hariç → kurulum geçerli kaldıkça
  görünür) + ölçülmüş kural adaylarını (rejim-Donchian) görür; coin başına tek, en fazla 10 (`mergeAgentCands`, test: `tests/bot.test.js`).
  `measured` yalnız ölçülmüş kural, `all` eski gevşek liste (15m/1H/4H, eşik 60, MTF yok).
- **Ajan sıfırlama `AGENT_RESET=<etiket>` (13.11)**: etiket hesaptakinden farklıysa ajan hesapları önce `docs/agent/archive/<etiket>/` altına tam olarak arşivlenir, sonra 300 $'a döner (işlem/pozisyon/emir/eğri sıfır); **dersler, parametreler ve günlük korunur**. Bir kez çalışır (etiket durumda saklanır); boş hesap yalnız etiketlenir, var olan arşiv ezilmez. Ajan işlemleri kaynak sinyalin anahtarını (`signalKey`) taşır → `signals.html` "Ajan vs sinyal" tablosu: aynı sinyalde ajan R / botun planı R (yönetim değeri), ajanın atladığı kapanmış sinyallerin R'si (seçim değeri), sinyal dışı işlemler. Test: `tests/agent-reset.test.js`.
- **3 kademeli erken kâr (`EARLY_TP` alanları `mid`, `midStop`; 13.11, varsayılan kapalı)**: `EARLY_TP={"pct":1.2,"portion":0.5,"tfs":["4H"],"mid":0.25,"midStop":"early"}` → erken hedefte %50 kapat + stop girişe, plandaki TP1'de %25 daha (Telegram "🎯 TP1 görüldü (3 kademe)"), sonra kalan %25'in stopu erken hedefe; kalan TP2 ya da stop. TP1 erken hedefin içindeyse ara kademe yok. R: `finalR` (bot/review/metrics.js ve src/ui/signals-lib.js aynı formül). Ajan hesapları bu alanları kullanmaz. Ölçüm (12 ay, düzeltilmiş motor `missTp`): eğ −0,062 / doğr +0,087R vs mevcut −0,080 / +0,052R; sıkı ölçüt yok. Test: `tests/bot.test.js`.
- **Ajan çıkış serbestliği `AGENT_EXIT=1` (13.11, varsayılan kapalı)**: ajan her açılışta kendi çıkış planını seçer (`exit`: erken hedef % ve payı, TP1 payı, TP1 sonrası stop entry/early/keep, iz süren stop ATR katı; paylar başlangıç adedine göre) ve açık pozisyonda `partial` (kısmi kapatma) kullanabilir; botun `EARLY_TP`'si ajan pozisyonlarına uygulanmaz. Karar girdisinde `vsSignal` (aynı sinyallerde ajan R vs bot R), kapanan işlemin yansımasında `botPlan` (aynı sinyalde botun durumu/R'si). **Gözden geçirme düzeni (her zaman):** her 10 kapanışta ara değerlendirme — kurallar (dersler + parametreler) yalnız `strong_finding` + sayısal kanıtla değişir; 30 kapanışta tam gözden geçirme. Test: `tests/agent-exit.test.js`.
- **Bybit çarpanlı sözleşmeler (`src/data/bybit-symbols.js`, 11.11)**: PEPE/SHIB/BONK gibi küçük fiyatlı coinler Bybit'te
  `1000PEPEUSDT`, `SHIB1000USDT`… olarak işlem görür. Telegram sinyal/takip/fib mesajlarına ve sinyal sayfası kartlarına
  "Bybit <sembol> (fiyat ×1000)" satırı eklenir: giriş/stop/erken/TP'ler OKX ham fiyatından 6 anlamlı haneyle (yuvarlanmış metinden
  değil) ve adet ÷ çarpan. Liste elle tutulur; düzeltme/ekleme Variables `BYBIT_MULT` (JSON, ör. `{"PEPE":{"sym":"1000PEPEUSDT","mult":1000}}`).
- **Bybit DEMO emirleri (`bot/exchange/`, 17.11, varsayılan kapalı)**: `BYBIT_DEMO=1` (Variable) + Secrets `BYBIT_DEMO_KEY` /
  `BYBIT_DEMO_SECRET` (ana hesapta Demo Trading → API) iken botun yeni 4H planları (kâğıt `waiting`) **yalnız Bybit demo hesabına**
  (sahte para) emir olarak gider; amaç emir tesisatını denemek ve kâğıt ↔ borsa sapmasını kaydetmek. İstemci (`bybit.js`) yalnız
  `api-demo.bybit.com`'a istek atabilir (host sabit, değiştirilemez; test kilitli). Akış "borsa-yerel": limit giriş + ekli tam pozisyon
  stopu (Full, LastPrice); miktar = `BYBIT_DEMO_RISK` $ (vars. 10) ÷ |giriş − stop|, adıma aşağı; kaldıraç `maxLeverage`. Dolumda reduce-only
  limit kademeler (erken hedef %50 · TP1 %25 [3 kademe] · TP2 kalan; erken hedefsiz: TP1 %50 · TP2); erken hedef dolunca stop dolum
  fiyatına, TP1 kademesi dolunca (`midStop: early`) erken hedefe (`trading-stop`; fiyat yeni stopun ötesindeyse kalan piyasa emriyle
  kapatılır). Kâğıt plan dolmadan kapanırsa (süre / kaçtı / bıçak) giriş iptal; borsada dolmuşsa pozisyona dokunulmaz, **sapma** yazılır.
  Kayıt `docs/signals/demo.json` (plan kimliği → emirler, dolum, stop taşımaları, kapanış K/Z ve R, kâğıt durumu, sapmalar, atlananlar ve
  nedenleri). Sembol başına tek iş; Bybit'te olmayan / en az emrin altındaki plan atlanır. Kuru koşu ve fixture'da emir yok; hata ana sohbete
  tekrarsız tek satır, tarama / kâğıt kayıt / sinyaller etkilenmez. Sınırlar: kâğıt bıçak teyidi ve zaman stopu borsaya yansımaz (bilinçli:
  sapma ölçülür); kısmi dolumda kademeler emir bitince kurulur; marjin modu (izole/çapraz) hesaptaki gibi kalır. Test: `tests/bybit-demo.test.js`.
- **Elle takip kaydı (`index.html` → ★ Takip listem → ＋ Elle işlem ekle, 12.11)**: taramada olmayan işlemler (arkadaşın PA
  işlemleri, kendi işlemin) coin/TF/yön/giriş/stop/TP1/TP2 + etiket (arkadaş/kendi/izlenen/bot) + kurulum zamanı (geçmiş olabilir) +
  limit geçerliliğiyle eklenir; bot kurallarıyla (`trackPlan`) izlenir, kurulumdan bu yana yeterli mum indirilir, kapanış zamanı
  gerçek mum. Virgüllü sayı kabul eder. `makeManualWatch` (test: `tests/watch.test.js`). Bulut açıksa tüm cihazlarda.
- **Yüksek ADX'te short ölçümü (17.11, ön kayıtlı: `docs/arastirma/on-kayit-adx-short.md`)**: `backtest/adx-short.mjs` (+ saf kısım
  `adx-short.js`), `backtest.yml` modları `adxshort` (4H, karar) ve `adxshort1h` (bilgi) → `docs/backtest/adx-short.json`. Backtest sayfasında
  "Sinyal adına göre" tablosu ADX / hacim adlarını aralıklara toplar (`backtest/names.js`).
- **Bybit hacim eşiği ölçümü (18.11, ön kayıtlı: `docs/arastirma/on-kayit-hacim-esigi.md`)**: `backtest/liq.mjs` (+ saf kısım `liq.js`,
  test `tests/liq.test.js`) → `docs/backtest/liq.json`. YEREL koşu (Bybit API Actions'tan kapalı): `node backtest/liq.mjs`; Bybit günlük
  cirosu `backtest/cache/liq/bybit-turnover.json` önbelleğinde. Kayma duyarlılığı, 100.000 $ hesabı (bileşik %1 / sabit 1.000 $) dahil.
- **"PSL AI" tarzı 8 ölçütlü puan ölçümü (20.11, ön kayıtlı: `docs/arastirma/on-kayit-psl-ai.md`, Aşama A)**: `backtest/psl.mjs` (+ saf kısım
  `psl.js`: 8 ölçüt, CCI, 1D EMA50/169 uyumu, motor + yazarın muhasebesi / 4 hedef simülatörü; test `tests/psl.test.js`) → `docs/backtest/psl.json`.
  YEREL koşu: `node backtest/psl.mjs` (mumlar `backtest/cache/psl/`); ön kayıtta yazmayan seçimler JSON'da `unstatedChoices`.
  Aşama B (klon: üst TF 1G / hafta / ay uyumu, 50 mum seviyesi, 2 ATR, taşımalı 4 hedef, kapanışla stop): `node backtest/psl.mjs --clone`
  → aynı dosyada `clone` anahtarı (BTC doğrulaması `clone.validation`); Aşama A alanları değişmez (betik kontrol eder).
- **Sinyal kanalı (17.11)**: Secret `TELEGRAM_SIGNAL_CHAT_ID` doluysa işlem sinyalleri (kurulum mesajı + grafiği, takip güncellemeleri, sonuç
  grafiği) yalnız o sohbete / kanala gider; özet, denetçi, momentum, fib uyarısı, sabah özeti ve sağlık uyarıları ana sohbette kalır.
  Paylaşılan kanalda kişisel "Pozisyon (risk … USDT)" satırı yazılmaz. Boşsa davranış değişmez. Bot kanalda yönetici olmalı.
- **☁ Bulut kaydı (`src/sync/`, 11.11)**: takip listesi (`watch.json`) ve gerçek işlemler (`trades.json`) kullanıcının **özel**
  GitHub deposunda (REST contents API) → telefon / iş / ev bilgisayarında aynı. Ayar (depo + ince taneli token, yalnız o depo
  Contents RW) her cihazın localStorage'ında; herkese açık depo reddedilir. Birleştirme id başına son `updatedAt`, silinenler
  (deleted) her iki yönde düşer, sha ile çakışmada yeniden dener (test: `tests/cloud.test.js`, `tests/watch.test.js`).
- **Benim işlemlerim takvimi (`signals.html` → R takvimi → "Benim işlemlerim", 11.11)**: Bybit Closed P&L CSV yüklenir
  (`src/trades/bybit.js`, başlıktan sütun bulur, çiftlenmez), günlük $ ve R (= K/Z ÷ "1R" tutarı, Deney B 1 $); bulut açıksa eşitlenir.
- **Bot: takip dışı açık planlar (11.11)**: TF'si taranmayan ya da listeden düşen coindeki açık planın mumları ayrıca indirilir
  (tur başına ≤ 8, mum sayısı ~1400'ü aşarsa üst TF: `catchUpTf`) ve gerçek fiyatla kapanır; kapanış zamanı = vuran mum
  (`closedBar`), 3 günden eskiyse Telegram'a sessiz, kayıtta `lateClose`.
- **İlk sinyal mesajı (19.11)**: `formatSetup` seviyeleri başlığın hemen altında, her biri kendi satırında ve tek sayı `<code>` içinde verir (📍 Giriş · 🛑 Stop · ⚡ Erken · 🎯 TP1 · 🏁 TP2; Telegram'da dokununca kopyalanır); puan ve döküm bloğun altında, sonda tek satır **Çıkış** planı.
- **Arkadaş sistemi aktarımı (`bot/friend.js`, 19.11, Variables `FRIEND_WAVE=1`, varsayılan kapalı)**: arkadaşın Elliott dalga botunun (Hasanwavebot) herkese açık kâğıt hesabındaki (kaynak artık **ilk 50 coin 4H** hesabı, `FRIEND_SOURCE` ile değişir: `r50-4h` varsayılan / `4h`; eski kaynaktan açılmış kayıtlar kapanana kadar eski dosyadan izlenir, geçiş koşusunda bildirim yok) yeni **short** pozisyonlar "🌊 ARKADAŞ SİSTEMİ" etiketiyle ayrı mesaj olarak aktarılır (açılış + kapanış). Bizim `history.json` kaydına, ajanlara ve demoya girmez; kayıt `docs/signals/friend.json`. İlk çalıştırmada mevcut pozisyonlar bildirilmez; 6 saatten eski açılış bildirilmez; long hiç aktarılmaz. Ölçülmüş kenar değildir (17.11 incelemesi: short'lar tek düşüş döneminden). `signals.html` "🌊 Arkadaş sistemi" bölümü `docs/signals/friend.json`'u ayrı gösterir (özet + tablo, `src/ui/friend-lib.js`; mevcut toplam / takvim / tablolara karışmaz).
- **HW ön kurulum uyarısı (`src/scan/hasanwave.js` + `bot/hwalert.js`, 07.12, Variables `HW_ALERT=1`, varsayılan kapalı)**: arkadaşın Elliott dalga botunun (Hasanwavebot) 4H **giriş** mantığının birebir JS portu (`wave_detector.py`: ATR%, zigzag, dalga-1 iç yapısı, 1D SMA50 üst TF süzgeci, `detect_wave3_setup`, seviyeler; `main.py`: eşik = max(dev × ATR%, 0,05), giriş TP/SL arasında, stop %0,5–30). Öğrenen ajanı dev'i (0,8 / 1,2 / 1,8 / 2,5) rastgele seçtiği için bizde dördü de taranır, aynı p0/p1/p2'yi veren dev'ler birleşir. Hacme göre ilk `HW_ALERT_TOP` (50) coin, son 300 4H mum (oluşan dahil; tarama satırı varsa yeniden kullanılır) + kurulum adayı olan coinde 1D son 60 mum. Mesajlar (08.12'den beri **kişisel sohbet**, `TELEGRAM_CHAT_ID` = sabah özetiyle aynı; ortak sinyal kanalına gitmez): **"⏳ HW kurulum hazır"** — son iki pivot onaylı, devam eden uç dalga-2 adayı (retrace %50–88,6, p0'ı geçmemiş, iç yapı ✓, üst TF ters değil); tetik = zigzag'ın adayı onaylayacağı fiyat (BUY aday·(1+eşik/100), SELL aday·(1−eşik/100)); stop / TP 1.272 / 1.618 / 2.0 adaya göre, R tetikten; tetikte stop %0,5–30 dışı ya da tetik 2,0 TP'nin ötesindeyse uyarı yok. **"🔄 güncellendi"** — aday uç uzadı ve tetik, son bildirilenden (tetik − stop) mesafesinin ≥ 1/3'ü kaydıysa; kurulum başına ≤ 2 (küçük kaymalar sessiz). **"▶ HW tetiklendi"** — arkadaşın tam süzgecinden geçen her yeni p0/p1/p2 kurulumu bir kez (önceden uyarı olup olmadığı yazılır); aynı p2 başka bir dev'de zaten tetiklendiyse "hazır" gönderilmez. Tur başına ≤ `HW_ALERT_MAX` (8) mesaj (fazlası sonraki tura); ilk çalıştırmada mevcut kurulumlar yalnız kaydedilir. Kayıt `docs/signals/hasanwave.json` (durum + son 500 olay). **Ne yapmaz:** `history.json`'a, demoya, ajanlara, momentum'a, plan / backtest motoruna girmez; mevcut `FRIEND_WAVE` aktarımı aynen sürer. Arkadaşın öğrenen ajanı dev'i rastgele seçtiği için her uyarı onun işlemi olmayabilir; ayrıca bir kurulum tetiklendikten saatler sonra da (ajan o dev'i seçtiği turda) girebilir. **Kâğıt / bilgi amaçlı:** bu kurulum ailesi (EW / zigzag) bu repoda ölçüldü ve sıkı ölçütü geçmedi. Doğrulama (07.12): arkadaşın `r50u-4h` hesabındaki 15 açık işlem, açılış anına kadarki OKX mumlarıyla yeniden üretildi; 15 / 15 yön, TP ve stop birebir.
- **Emir fişi (`tools/trades/ticket.mjs`, 18.11)**: `node tools/trades/ticket.mjs NEAR [--risk 0.5]` botun son 4H planını Bybit'e elle girilecek sayılara çevirir (giriş, stop, üç kademe adedi, kaldıraç sınırı, uyarılar). Emir göndermez, anahtar kullanmaz; kullanım adımları `emir-fisi` skill'inde.
- **Dolma şansı rozeti (tarayıcı, 22.11)**: limit girişli sonuç satırında "Dolma ~%31" (`src/scan/fillchance.js`): fiyatın TP1'den önce girişe gelme olasılığının kaba ölçüsü = TP1'e uzaklık ÷ (girişe + TP1'e uzaklık), yönsüz piyasa varsayımı. Kırmızı < %30, sarı < %50, yeşil ≥ %50; fiyat bölgedeyse gösterilmez. Kural / süzgeç değil, bilgi (takip kaydında fib kesişimi n 33: < %30 olan 12 kaydın 0'ı doldu). Takip geçmişi aracındaki `pFill` aynı işlev.
- **Bybit'ten veri çekme (`tools/trades/fetch.mjs`, 22.11)**: `node --dns-result-order=ipv4first tools/trades/fetch.mjs --from 2026-11-10 [--merge <eski orders.csv>]` gerçek hesabın kapanışlarını ve emir geçmişini `rtable.mjs` biçiminde CSV'ye yazar. Yalnız okuma (iki GET yolu, testle kilitli); anahtar Mac anahtar zincirinden (`bybit-readonly`), yalnız yerelde çalışır. Giriş emrine ekli stop `sl:` önekli yapay satır olarak eklenir (site dışa aktarımında yok). API iptal / devre dışı emirleri yalnız son ≈ 2–3 gün için verir; fonlama alanı yok (0).
- **Takip listesi geçmişi (`tools/watch/history.mjs`, 22.11)**: özel depodaki `watch.json`'un tüm git sürümlerinden silinmiş kayıtlar dahil her ★ kaydı yeniden kurar, açık olanları OKX mumlarıyla sonuna kadar oynatır ve performans tablosu çıkarır (TF · yön · ilk sinyal · check list ✓ · etiket · stop % · giriş uzaklığı ATR · pFill kırılımları). `node tools/watch/history.mjs --repo <sahip/ad> [--from 2026-11-01] [--offline] [--json tools/watch/out/x.json]` (ya da `--dir <yerel klon>` / `WATCH_REPO`). Sütunlar: **pFill** = eğilimsiz rastgele yürüyüşte önce girişe dokunma olasılığı (fiyat girişe ne kadar uzak, TP1'e ne kadar yakın); **gapLeft** = eklemeden sonra girişe en çok yaklaşmanın kalan mesafesi (0 = dokundu, 1 = hiç yaklaşmadı, > 1 = uzaklaştı); **net R** = R − %0,1 gidiş-dönüş maliyet ÷ stop %; `*` = silinmiş kayıt oynatıldı. Kâğıt R; n < 30 = iddia yok. Çıktılar `tools/watch/out/` altında (gitignore, kişisel veri).
- **Gerçek işlem analizi (`tools/trades/`, 10.11)**: `rtable.mjs` Bybit Closed P&L + Order History CSV'sinden pozisyonları,
  ilk SL'yi (plan stopu), R'yi ve kırılımları çıkarır; `replay.mjs` aynı işlemleri Binance 5m arşiv mumlarıyla yeniden oynatır
  (gerçek / plana sadakat / 1,5R kuralı / ara TP / iz süren stop). CSV'ler kişisel veridir, repoya konmaz (`.gitignore`).
- **Hyperliquid trader incelemesi (`tools/hyperliquid/`, 11.11)**: `portfolio.mjs` lider tablosu adaylarının hesap/PnL
  geçmişini, `fills.mjs` son 180 günün dolumlarını (API en fazla ~10.000 dolum verir) çeker; `analyze.mjs` dolumlardan
  düz→düz pozisyonları (`episodes.js`, test: `tests/hyperliquid.test.js`) çıkarıp kazanma, kazanç/kayıp oranı, ortalama
  kayıp birimiyle R, kayıp kuyruğu, tutma süresi, kaldıraç (pozisyon / hesap), long/short, BTC günlük yönü (EMA20) ve
  4H giriş sınıfını (trend / geri çekilme / kırılım / ters, EMA20/50 + 20 mum aralığı) hesaplar. Bulut oturumunda Node
  için `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt` gerekir. Ham veri repoya konmaz.
- **Ani hareket (spike) ölçümü (`tools/spike/`, 11.11)**: `run.mjs <klasör>` Binance USDT-M 15m aylık CSV'lerinden (BTC/ETH/SOL)
  gövdesi ≥ k×ATR14 mumları bulur (15m ve 1H, k = 2/3/4); sonraki 1–96 mumda yönlü getiri (ATR), devam oranı, gövdenin
  %50'sinin geri alınması ve "önce yeni uç" oranı; günlük EMA20 trendine göre ayrım; bekle-w-mum ters (fade) / devam işlemi
  (stop payı, hedef m×R, 64 mum, maliyetli/maliyetsiz, eğitim/doğrulama 2/3) ve "yeni uç + geri dönüş" (`simSweep`: 16 mum içinde
  olay ucu aşılıp içeri kapanınca ters giriş, stop yeni ucun ötesinde). İkinci argüman sembol listesi (ör. ilk 30); altcoinlerde
  hedge'li R ve "en iyi ay hariç" raporlanır. Saf fonksiyonlar `spike.js` (test: `tests/spike.test.js`).

**Bybit demo nerede çalışır (17.11.2026):** GitHub Actions sunucuları (ABD) `api-demo.bybit.com`'dan HTTP 403 alır
(`.github/workflows/net-check.yml` ile denendi) → `BYBIT_DEMO` Variables'ta **açılmaz**; demo adımı Bybit'e erişebilen bir makinede
yerel başlatıcıyla çalışır: `node bot/exchange/local.mjs` (bir tur) · `--check` (yalnız bağlantı / anahtar denemesi). Anahtarlar
`~/.config/kripto-demo/env` dosyasında (`BYBIT_DEMO_KEY`, `BYBIT_DEMO_SECRET`, `BYBIT_DEMO_RISK`; `BYBIT_DEMO_RISK_PCT=1` → her yeni emirde o anki demo özsermayesinin %1'i); planlar depodaki
`docs/signals/history.json`'dan okunur (en çok bir tur gecikme). `tools/demo-runner/run.sh <klon>` depoyu çeker, turu koşar,
`docs/signals/demo.json` değiştiyse commit + push eder (launchd / cron 15 dakikada bir; klon iCloud dışında). Makine uykudayken
yeni emir girilmez ve stop taşınmaz; açık pozisyonu borsadaki stop ve bekleyen kâr emirleri korur.
**OKX ↔ Bybit dolum teyidi (23.11.2026):** kâğıt (OKX) girişi doldu sayarken Bybit demo emri hâlâ açıksa Telegram'a bir kez "OKX'te doldu, Bybit demoda henüz dolmadı" satırı gider (Bybit son fiyatı + girişe uzaklık); sonra dolarsa "Bybit demoda da doldu (≈ N dk sonra)", dolmadan iptal olursa "hiç dolmadı". Yalnız bilgi; emir / kural değişmez. Mesaj için yerel env dosyasında `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` gerekir; tur 15 dakikada bir koştuğundan satır giriş mesajından ≈ 15–30 dk sonra gelir.

**Ters gün tanısı (24.11.2026):** `node backtest/cluster.mjs [--in docs/backtest/live-trades.json]` → `docs/backtest/cluster.json`. Girdi, taramanın (`sweep.mjs`) "canlıya eşit" satırı için yazdığı işlem dökümüdür (`live-trades.json`; commit edilmez, Actions artefaktında). Çıktı: kayıpların günlere dağılımı (aynı yönde ≥ 5 stop = ters gün), aynı yönde ≤ N açık sınırının etkisi, hafta günü tablosu ve Pazartesi farkı (gün bloklu bootstrap). Ön kayıt: `docs/arastirma/on-kayit-ters-gun.md`; test `tests/cluster.test.js`.

**Killzone tanısı (25.11.2026):** `node backtest/killzone.mjs --in <live-trades.json>` → `docs/backtest/killzone.json`. Tam stopların ve dolumların saatini OKX 1H mumlarından bulur (yalnız yerelde; önbellek `backtest/cache/kz-1h.json`), Londra (02–05 NY) ve New York (07–10 NY) killzone paylarını zaman ve BTC oynaklık payıyla karşılaştırır, dolumu killzone'da olan ↔ diğerleri farkını verir. Dökümde `stop` alanı gerekir (25.11'den sonraki tarama koşuları). Test: `tests/killzone.test.js`.
