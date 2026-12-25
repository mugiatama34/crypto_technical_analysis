# Ön kayıt — X'ten giriş, üçgenin E'si, kesişimde RSI maddesi (25.12.2026)

**Durum: kullanıcı isteğiyle başladı (25.12.2026: "Rsi çizgisi, üçgenin E'si ve x'ten giriş derslerde varsa sistemde de olması gerekir").**
Tanımlar ve eşikler orkestratörün. Bu dosya commit edildiğinde sonuç görülmedi; yalnız iki coinlik deneme koşusu işlem SAYISINI yazdı
(X 78, E 44, kesişim 78 dolum; RSI var 24, yok 54). Tanım değişmez (değişirse tarihli not + neden).

## Görülmüş veri (kanıt sayılmaz)
- Uyumsuzluk ailesi tek başına giriş olarak ölçüldü, kenar yok; burada yeniden sınanmaz. Yeni olan: fib × ABC kesişimine EK işaret olarak RSI,
  ve RSI'ın kendi trend çizgisi.
- Kesişim kör limit: −0,17R / +0,11R; "yavaş geliş" farkı geçmedi. Aynı 36 ay bu akraba soruları gördü.

## Üç birincil soru (ayrı kararlar; üçü birden denendiği için tek geçen satır temkinle okunur)
1. **X:** W'nin 0,786 ya da 0,886 geri çekilmesi × X'in içindeki A'nın 1,272 uzantısı (≤ 0,5 ATR), W'nin içi 3 parça → limit giriş kârlı mı?
2. **E:** daralan üçgende C / A ve D / B 0,5–0,786 ise D'den 0,618 × C uzağa limit giriş kârlı mı?
3. **RSI:** 0,618 × 1,272 kesişiminde RSI işareti olanlar (uyumsuzluk YA DA kırılmış RSI çizgisi) olmayanlardan iyi mi?
Yazılı beklenti: X ve E'de kenar yok ya da sonuçsuz (E seyrek); RSI farkı sıfırdan ayırt edilemez.

## Tanımlar (`src/scan/dersler.js`, oranlar log ölçekte)
- X: stop W'nin başının 0,2 ATR ötesi; hedef 1 W'nin ucu, hedef 2 W'nin −0,236'sı. W en az 3 ATR. A'nın geri alınması 0,382–1,0.
- E: önceki itki ≥ 3 ATR; A itkiyi bütünüyle geri almaz; B 0'ı, C A'yı, D B'yi geçmez; hiçbir bacak temiz 5'li değil. Stop C'nin 0,2 ATR ötesi;
  hedef 1 üçgenin başladığı uç (0), hedef 2 itkinin −0,236'sı.
- RSI(14), kapanmış mumlar, dolum mumundan öncesi. Uyumsuzluk: giriş A'nın ötesinde, RSI'ın son ucu A'dakinden ≥ 1 puan geride. Çizgi: itkinin
  başından beri RSI'ın 8 puanlık dönüşlerinden düzeltme yönünde sıralanan son iki tepe (long); kırılma = kapanışta çizginin 1 puan ötesi.

## Veri ve kurulum
`backtest/cache/elliott` (OKX, 49 coin, 36 ay, 1H; 4H toplanır), 2/3 eğitim, 1/3 doğrulama, zigzag ks 2/3/4, dönüşler nedensel. Plan süzgeci,
maliyet, fonlama, çıkış ve dolum varsayımları `on-kayit-hoca-kontrol.md` ile aynı (yarısı hedef 1'de, sonra başa baş). X ve E limiti yapının
süresi kadar geçerli (20–200 mum). Aynı coin ve dilimde bekleyen ya da açık işlem varken yenisi yok.

## Geçme ölçütü
- **X, E:** sıkı ölçüt (iki dilimde ort. R > 0, PF > 1,1), hedge'li R > 0, en iyi ay atılınca > 0, dilim başına n ≥ 100. n < 100 → **sonuçsuz**.
- **RSI:** fark (net R ve hedge'li) iki dilimde > 0 ve bloklu bootstrap %95 alt ucu > 0; grup ve dilim başına n ≥ 100, yoksa **sonuçsuz**.
- Sonuç ne olursa olsun Fi'de okuma / tarama etiketi olarak gösterilir (kullanıcının isteği); bota ve küme puanına girmez. Geçmeyen,
  ekranda ölçüm sonucuyla birlikte yazar.

## Bilgi satırları (seçim yapılmaz)
1H ↔ 4H; uyumsuzluk ↔ çizgi ayrı; yavaş + RSI.

## Bilinen sınırlar
Hocanın göz kararı (üst derece sayım, üçgenin 4 / B / X / Y'de olması) kodlanmadı. Evren bugünün coinleri; coinler birlikte oynar.

## Sonuç (25.12.2026; `docs/backtest/ders-kurulumlari.json`, ön kayıt commit'i 20:07:28, koşu 20:07:32)
| Satır | Eğitim ort. R / PF (n) | Doğrulama ort. R / PF (n) | Hedge'li eğ / doğr | Karar |
|---|---|---|---|---|
| **X'ten giriş** | −0,121 / 0,86 (759) | −0,188 / 0,79 (520) | −0,193 / −0,265 | **geçmedi** |
| **Üçgenin E'si** | −0,048 / 0,95 (460) | −0,048 / 0,94 (424) | −0,232 / −0,300 | **geçmedi** |
| **Kesişim, RSI var** | −0,165 / 0,78 (230) | +0,132 / 1,20 (158) | −0,151 / +0,174 | fark −0,030R, %95 −0,231 … +0,164 → **geçmedi** |
| Kesişim, RSI yok | +0,015 / 1,02 (616) | −0,050 / 0,93 (500) | −0,049 / −0,127 | |

- RSI çizgisi kırık olanlar eğitimde −0,189R, doğrulamada +0,249R: işaret değiştiriyor. Bundan kural seçilmez, başka eşik denenmez.
- **Metin ↔ kod farkı:** yukarıda "itkinin başından beri" yazıyor; koşudan önce commit edilen kod RSI çizgisini itkinin UCUNDAN (3 mum öncesinden) arıyor.
  Ölçülen tanım koddur; sonuçtan sonra değişmedi.
- Kullanım: Fi'de okuma maddesi ve etiketli kart; kartlar listenin sonunda, bildirim ve küme puanı yok. Ekranda 20 mumdan eski kırılma "uyuyor"
  saydırmaz ve girişine değip uzaklaşan X / E düşer; bunlar gösterim kuralı, ölçümde yoktu.
- Dalgaların alt dilimde sayılması (`src/scan/altdilim.js`) aynı gün eklendi, bu ölçüme girmedi ve ayrıca ölçülmedi.

### Bağımsız inceleme notları (25.12.2026)
- Ayrı yazılmış kod (kendi ATR, ZigZag, çıkış simülasyonu) aynı kararları verdi; ileriye bakma bulunmadı; bot değişmedi.
- **İkinci metin ↔ kod farkı:** "bekleyen işlem varken yenisi yok" yalnız sonradan DOLAN emirlerde uygulanıyor (dolmayan emir 1 mum bekletiyor; `hoca-kontrol.mjs` de böyle).
  Metindeki kuralla: X −0,092 / −0,170, E −0,086 / −0,136, RSI farkı −0,028 (−0,222 … +0,158). Kararlar aynı; ekrandaki "100 $ riskle yaklaşık …" aralıkları iki hesabı da kapsar.
- **Üçüncü fark:** X'te W "3 parça" yazıyor; kod kuralı bozuk 5'liyi de W sayıyor (dolanların ≈ %38'i). Yalnız 3 parçalı W: −0,143 (469) / −0,243 (322), karar aynı.
- **Alt dilim sayımı, sentetik deneme** (tür başına 500, gürültü %0 / 1,5 / 3): 2'si sığ 4'ü derin kurallı itkiye "3 parça" deme oranı ilk sürümde %73–93'tü, düzeltilince %0 / 3 / 10; gerçek 3'lüye "3 parça" %100 / 99 / 81.
  Rastgele yürüyüşte %12 "5", %38 "3" der. İlk sürümde gerçek bacaklarla karıştırılmış mumlar arasında fark yoktu (5'li %5 ↔ %6); yeni sürüm bu açıdan ölçülmedi. Etiket kanıt değil, okuma yardımı.
