// Tarama presetleri: hangi detektörler açık, ağırlıklar, min puan. UI'da tek tıkla seçilir.
export const PRESETS = [
  {
    id: 'all', name: 'Hepsi', desc: 'Tüm detektörler, varsayılan ağırlıklar.',
    detectors: null, weights: {}, minScore: 30,
  },
  {
    id: 'ict', name: 'ICT giriş', desc: 'Yapı + FVG + OB + likidite + OTE; mum teyidi ve fib destek.',
    detectors: ['structure', 'fvg', 'orderblock', 'liquidity', 'fibonacci', 'candlesticks'],
    weights: { structure: 1.2, fvg: 1.2, orderblock: 1.3, liquidity: 1.3, fibonacci: 0.6, candlesticks: 0.4 }, minScore: 35,
  },
  {
    id: 'ew3', name: 'Elliott 3. dalga', desc: 'Dalga-3 setup\'ları, fib çakışmaları ve uyumsuzluk teyidi.',
    detectors: ['elliott', 'fibonacci', 'divergence', 'structure'],
    weights: { elliott: 1.5, fibonacci: 0.9, divergence: 0.7, structure: 0.5 }, minScore: 35,
  },
  // Elliott kalıbına özgü taramalar: yalnız kural motorunun geçerli saydığı sayımlar (ders: Diyagonaller, Zigzag & Flat).
  // Tek detektör olduğu için küme puanı düşük kalır; minScore buna göre. Kalıp seçimi detectorOpts.elliott.patterns ile.
  {
    id: 'ew_diagonal', name: 'EW diyagonal', desc: 'Yalnız leading/ending diagonal sayımları (daralan/genişleyen); dalga-3 setup\'ları kapalı. Tamamlanan diyagonalde ters yön hedefi.',
    detectors: ['elliott'], weights: { elliott: 2.0 }, minScore: 20,
    detectorOpts: { elliott: { patterns: ['diagonal'], wave3: false, minScore: 50, maxCounts: 4 } },
  },
  {
    id: 'ew_zigzag', name: 'EW zigzag', desc: 'Yalnız zigzag (5-3-5) düzeltme sayımları: C dalgası hedefleri ve tamamlanmış zigzag sonrası trend yönü.',
    detectors: ['elliott'], weights: { elliott: 2.0 }, minScore: 20,
    detectorOpts: { elliott: { patterns: ['zigzag'], wave3: false, minScore: 50, maxCounts: 4 } },
  },
  {
    id: 'ew_flat', name: 'EW flat', desc: 'Yalnız flat (3-3-5: regular / expanded / running) düzeltme sayımları ve C dalgası hedefleri.',
    detectors: ['elliott'], weights: { elliott: 2.0 }, minScore: 20,
    detectorOpts: { elliott: { patterns: ['flat'], wave3: false, minScore: 50, maxCounts: 4 } },
  },
  {
    id: 'fib_cluster', name: 'Fib kesişimi (tüm oranlar)', desc: 'İtki sonrası ABC düzeltmesi: itkinin 0,5/0,618/0,786 geri çekilmesi ile A bacağının B\'den 1,272/1,382/1,618 uzantısı aynı yerdeyse giriş bölgesi (0,618×1,272 öncelikli); yön itkinin yönü.',
    // Tek sinyal: oluşurken puan ≈ 6–16, bölgede ≈ 28 → minScore 5 (20 iken liste hep boş kalıyordu). Üç ZigZag eşiği (15m gürültüsü).
    detectors: ['fibonacci'], weights: { fibonacci: 2.0 }, minScore: 5,
    detectorOpts: { fibonacci: { only: 'cluster', clusterKs: [2, 3, 4], bRetr: [0.382, 1.0], waveNote: true } },
  },
  {
    id: 'fib_cluster_618', name: 'Fib kesişimi (yalnız 0,618×1,272)', desc: 'Aynı kural, yalnız itkinin 0,618 geri çekilmesi × A\'nın 1,272 uzantısı (diğer oran çiftleri gösterilmez).',
    detectors: ['fibonacci'], weights: { fibonacci: 2.0 }, minScore: 5,
    detectorOpts: { fibonacci: { only: 'cluster', clusterKs: [2, 3, 4], bRetr: [0.382, 1.0], clusterRetr: [0.618], clusterExt: [1.272], waveNote: true } },
  },
  {
    // Hocanın 4. dalga kuralı; 21.12.2026 ölçümünde GEÇMEDİ (docs/arastirma/on-kayit-elliott-hoca.md). Kullanıcı kararı: uyarı etiketiyle
    // ayrı tarama. Diğer presetlerde ve botta çalışmaz (only: 'wave4' yalnız burada).
    id: 'ew_wave4', name: '4. dalga 0,382 (testi geçmedi)', desc: 'Bakılacak yer, sinyal değil: 36 aylık 4H testini geçmedi. 3. dalganın 0,382 geri çekilmesi; stop 0,5\'in ötesi, hedef −0,236. 4H dışında ölçülmedi.',
    detectors: ['fibonacci'], weights: { fibonacci: 2.0 }, minScore: 5,
    detectorOpts: { fibonacci: { only: 'wave4' } },
  },
  {
    id: 'ew_corrections', name: 'EW düzeltmeler', desc: 'Zigzag + flat + diyagonal birlikte; fib desteğiyle.',
    detectors: ['elliott', 'fibonacci'], weights: { elliott: 1.8, fibonacci: 0.6 }, minScore: 25,
    detectorOpts: { elliott: { patterns: ['zigzag', 'flat', 'diagonal'], wave3: false, minScore: 50, maxCounts: 4 } },
  },
  {
    id: 'harmonic', name: 'Harmonik PRZ', desc: 'Harmonik kalıplar + fib + mum dönüşü.',
    detectors: ['harmonic', 'fibonacci', 'candlesticks', 'divergence'],
    weights: { harmonic: 1.5, fibonacci: 0.8, candlesticks: 0.5, divergence: 0.6 }, minScore: 35,
  },
  {
    id: 'breakout', name: 'Kırılım', desc: 'Formasyon kırılımları, Donchian/sıkışma, hacim, yapı.',
    detectors: ['patterns', 'triangles', 'indicator', 'structure', 'liquidity', 'wyckoff'],
    weights: { patterns: 1.2, triangles: 1.2, indicator: 0.8, structure: 0.8, liquidity: 0.7, wyckoff: 0.8 }, minScore: 35,
  },
  {
    id: 'reversal', name: 'Dönüş', desc: 'Likidite süpürmesi + uyumsuzluk + mum + harmonik + Wyckoff.',
    detectors: ['liquidity', 'divergence', 'candlesticks', 'harmonic', 'wyckoff', 'orderblock', 'fvg'],
    weights: { liquidity: 1.3, divergence: 1.1, candlesticks: 0.6, harmonic: 1.0, wyckoff: 1.0, orderblock: 0.8, fvg: 0.7 }, minScore: 35,
  },
];

export const PRESET_MAP = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
