# Ön kayıt — 0,618 × −0,236 kesişimi (02.01.2027)

**Durum: kullanıcı onayladı (02.01.2027: "Kesinlikle hazırla").** Tanım ve eşikler orkestratörün. Bu dosya commit edildiğinde sonuç hesaplanmamıştı; tanım değişmez.

## Nereden çıktı
Ders 1, çakışma bölümü: itkinin 0,618'i ile düzeltmedeki ilk bacağın (P1→A) −0,236'sı aynı yerdeyse orada dönüş beklenir. Fi bunu kart şartı olarak kullanmıyor; Hoca kontrolü de
−0,236'yı P1→A'dan değil A–B'den hesaplıyordu. Görülmüş veri yok.

## Soru ve beklenti
Bu kesişimden giriş kazandırıyor mu? Beklenti: hayır (0,618 × 1,272 iki dönemde de kazandırmadı).

## Veri
Asıl sınav Bybit 2021–2023, 122 coin; yön kontrolü OKX 2024–2026, 49 coin; 1H + 4H. Bu veriler başka Fib sorularını gördü, bu kesişimi görmedi.

## Kurulum
- Pencere ve dönüşler `clusterSetups` ile aynı (ZigZag 2, 3, 4 ATR; oluşan son dönüş dahil; itki ≥ 3 ATR; B, A'nın %38,2–100'ünü geri alır; fiyat bölgeye değmemiş).
- Kesişim: itkinin 0,618'i ile A − 0,236 × (P1−A) arası ≤ 0,5 ATR, log ölçek. Giriş ikisinin ortası.
- Stop 0,886 + 0,2 ATR, hedef 1 = P1, hedef 2 = itkinin −0,236'sı, stop ≥ %1, hedef 1'de RR ≥ 1,7; yarım + başa baş; bekleme, maliyet, dolum sırası öbür Fi ölçümleriyle aynı. Coin × dilim başına tek açık işlem.

## Geçme ölçütü (tek birincil test)
2021–2023'ün ilk 2/3'ünde ve son 1/3'ünde ort. R > 0, PF > 1,1, hedge'li R > 0 ve 2024–2026'da ort. R > 0 → **geçti (aday)**. Dilim başına n < 100 → **sonuçsuz**. Diğer → **geçmedi**.

## Bilgi satırları (karar vermez)
Aynı dört noktada kesişim aranmadan 0,618'den giriş (çakışmanın katkısı) · yavaş ↔ hızlı geliş · B %50–78,6 (dersteki gibi 0,618 dolayı) · 1,272 de tutanlar · 1H ↔ 4H · long ↔ short.

## Bilinen sınırlar
15m ölçülmez. Yalnız bugüne kadar yaşayan coinler. Hocanın baktığı dalgayı makine ayırmaz.

## Sonuç (02.01.2027; `docs/backtest/kesisim-236.json`; betik `backtest/lab/kesisim-236.mjs`)
| Dönem | n | Ort. R / PF | Hedge'li R |
|---|---|---|---|
| 2021–2023 ilk 2/3 | 3.422 | −0,031 / 0,96 | −0,042 |
| 2021–2023 son 1/3 | 3.266 | −0,065 / 0,91 | −0,027 |
| 2024–2026 | 2.634 | −0,077 / 0,89 | −0,084 |

- **Geçmedi.** Çakışmanın katkısı da görülmedi: aynı şekilde kesişim tutmayan 0,618 girişleriyle fark +0,021R (%95 −0,037 … +0,080) ve −0,041R (−0,125 … +0,043).
- Bilgi: hızlı gelenler iki dönemde de daha kötü (−0,155 / −0,130R), ama yavaş gelenler de kazandırmıyor (−0,011 / −0,056R). 4H iki dönemde ters işaretli (+0,068 / −0,078R).
- Sağlama: aynı tarama 1,272 ile çalıştırılınca `clusterSetups` listesini verir (`tests/kesisim-236.test.js`).
