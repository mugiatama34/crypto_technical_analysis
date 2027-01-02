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

## Sonuç (25.12.2026; `docs/backtest/hoca-kontrol.json`, 49 coin, 1504 dolan işlem)
**Sıra hatası:** ölçüm, ön kayıt commit'inden 22 saniye ÖNCE bitti (19:47:17 / 19:47:39; commit çağrısı geri çevrildi, aynı anda verilen koşu çalıştı). Yukarıdaki metin ve kod koşudan
önce yazılmıştı ve sonuçtan sonra değişmedi, ama git geçmişi bunu kanıtlamaz; commit başlığındaki "koşudan önce" yanlıştır.

| Satır | Eğitim ort. R / PF (n) | Doğrulama ort. R / PF (n) | Hedge'li eğ / doğr |
|---|---|---|---|
| **Yavaş geliş** | +0,030 / 1,04 (592) | +0,003 / 1,00 (468) | −0,024 / −0,052 |
| **Hızlı geliş** | −0,184 / 0,77 (254) | −0,029 / 0,96 (190) | −0,201 / −0,060 |

- Fark +0,136R, %95 aralık −0,070 … +0,339 (hedge'li +0,105, −0,055 … +0,268) → **geçmedi**. İki dilimde de yavaş taraf iyi ama rastlantıdan ayırt edilemiyor.
- "Yavaş" tek başına da kural değil (≈ 0R). Diğer maddeler dilimler arasında işaret değiştiriyor ya da çok seyrek; "üçüncü ölçü" ✓ olanlar iki dilimde de ✗'ten kötü.
- Kullanım: Fi kartında yalnız okuma yardımı; bota, bildirime ve filtreye girmez. İleriye dönük kayıt sunucuda (`hoca-kayit.jsonl`). Başka eşik denenmez.

### Bağımsız inceleme notları (25.12.2026)
- Birincil dört hücre ayrı kodla yeniden hesaplandı, aynı çıktı. Bot kuralı 2.725 pencerede değişmedi.
- Bekleyen emir de yeni sinyali engelliyor (metin yalnız "açık işlem" diyordu); yalnız açık işlem engelleyince tablo ve karar aynı.
- 1504 dolumun 523'ünde fiyat dolumdan önce sinyal anındaki B'yi aşmıştı: "yapı", "son bacak", "üçüncü ölçü" bilgi satırları bu işlemlerde eski B ile. Birincil etiket etkilenmez.
- "İç −0,236" bağımsız ölçü değil: B, A'nın tamamına yakınını geri alınca 1,272 ile kendiliğinden çakışır. Ders öyle saydığı için maddede kalır.
- Fi, bölgeye 0,35 ATR yaklaşmayı "geldi" sayar; ölçüm tam değmeyi.
- **Ekran tanımı değişti (sonuçtan sonra, iki incelemenin ortak bulgusu):** yalnız "iç −0,236" tutuyorsa üçüncü ölçü artık ✓ sayılmaz. Yukarıdaki "üçüncü ölçü" ve ✓ sayısı satırları eski tanımladır; birincil test etkilenmez.
- **Not (02.01.2027):** −0,236 artık ekranda ilk bacaktan (P1→A) hesaplanır, ders öyle söylüyor; yukarıdaki ölçüm A–B'den hesaplıyordu. Madde bu ölçüyü tek başına ✓ saymadığı için kayıt ve sayım değişmez.
