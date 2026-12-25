# Ön kayıt — Hoca kontrolü: "yavaş gelirse al" (25.12.2026)

**Durum: kullanıcı isteğiyle başladı (25.12.2026: "kur ve … tarama sistemimizi de bu derslere göre gözden geçir … puanlama da dahil").** Tanımlar ve
eşikler orkestratörün; bu dosya commit edildiğinde aşağıdaki sorular için ölçüm yapılmamıştı. Tanım değişmez (değişirse tarihli not + neden).

## Nereden çıktı (görülmüş veri — kanıt sayılmaz)
- Kesişimin kendisi (0,618 × 1,272, kör limit) aynı 36 ayda ölçüldü: −0,17R / +0,11R, kenar yok (`on-kayit-elliott-hoca.md`). Bu YENİDEN sınanmaz.
- Orada "yavaş geliş" yalnız 4. dalga planında bilgi satırıydı (n 22 / 19, iyileştirmedi). Kesişim için asıl soru olarak hiç ölçülmedi.
- İtkinin iç sayımı 5m ve 15m'de ölçüldü, ayırmadı (`on-kayit-fib-dalga.md`); burada yalnız bilgi satırı.

## Soru ve beklenti
Kesişim bölgesine YAVAŞ gelen kurulumlar (düzeltme süresi ≥ itki süresi) HIZLI gelenlerden iyi mi? Yazılı beklenti: fark sıfırdan ayırt edilemez.

## Veri ve kurulum
- `backtest/cache/elliott` (OKX vadeli, 49 coin, 36 ay, 1H; 4H bundan toplanır). Zamanla 2/3 eğitim, 1/3 doğrulama. Zaman dilimi 1H ve 4H birlikte.
- Kurulum: `clusterSetups` (Fi'nin kuralı, log ölçek, ks 2/3/4). Giriş bölge ortasına limit, stop itkinin 0,886'sının 0,2 ATR ötesi, TP1 itki ucu
  (yarısı, sonra başa baş), TP2 itkinin −0,236'sı. Stop ≥ %1 ve TP1'de RR ≥ 1,7. Limit, itki süresinin 3 katı geçerli (en az 20, en çok 200 mum);
  dolmadan itki ucu aşılırsa iptal. Aynı coin ve dilimde açık işlem varken yeni sinyal yok. En çok 480 saat (1H) / 120 mum (4H) tutulur.
- Komisyon %0,05 + kayma %0,05, fonlama %0,01 / 8 saat, `fillBarTp: 'lower'` (4H'de alt mum 1H; 1H'de dolum mumunda hedef sayılmaz).
- **Etiket (nedensel):** `src/scan/hoca.js` `hocaKontrol`, dolum mumundan ÖNCEKİ mumlar + dolum anının girişe değen fiyatıyla. Yavaş: itki ucundan dolum
  mumuna geçen süre ≥ itkinin süresi.

## Geçme ölçütü (tek birincil test)
- **Yavaş − hızlı farkı** (net R): iki dilimde de > 0 ve tüm dönemde güne göre bloklu bootstrap %95 aralığının alt ucu > 0; hedge'li R farkı da iki
  dilimde > 0. Grup ve dilim başına n ≥ 100, yoksa **sonuçsuz**. Diğer her durum → **geçmedi**.
- Geçerse bile aday: "yavaş" grubu ayrıca sıkı ölçütü (ort. R > 0, PF > 1,1, hedge'li > 0, iki dilim) sağlamadıkça tek başına giriş kuralı olmaz.

## Bilgi satırları (karar vermez, seçim yapılmaz)
Diğer dört madde (itki 5 parça, düzeltmenin yapısı, son bacak, üçüncü ölçü) ✓ ve ✗; ✓ sayısı 0–1 / 2 / 3+; 1H ↔ 4H; long ↔ short.

## Bilinen sınırlar
Aynı 36 ay akraba soruları gördü; evren bugünün coinleri. Hocanın göz kararı (senaryo, RSI çizgisi, kanal okuması) kodlanmadı. Coinler birlikte oynar.
