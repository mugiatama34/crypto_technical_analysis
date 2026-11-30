// Denetçi ajan: kâğıt sistemin günlük denetimi. Yalnız gözlem ve öneri üretir; kural değiştirme yetkisi yoktur.
// Öneriler test edilebilir varyant olarak (taramanın bildiği alanlar) araştırmacıya kuyruklanır.
import { call } from '../agent/manager.js';

/** Araştırmacının taramaya aktarabildiği güvenli alanlar (backtest/sweep.mjs passes/rebuild/evaluate). */
export const VARIANT_ENUMS = { trend: ['adx', 'ema', 'both'], htfTrend: ['with', 'notAgainst'], btcTrend: ['with', 'against'] };
export const VARIANT_FIELDS = ['tfs', 'minScore', 'onlyLimit', 'skipWeekend', 'hoursUtc', 'excludeHoursUtc', 'trend', 'adxMin', 'mtf', 'knifeGuard', 'timeStop', 'tp1Pct', 'tp1R', 'tp1Portion', 'keepTp2', 'tpScheme', 'trailAtr', 'stopPadAtr', 'minRiskAtr', 'htfTrend', 'btcTrend', 'excludeGroups', 'excludeDetectors', 'requireAnyGroup'];

export const AUDIT_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['summary', 'health', 'findings', 'researchRequests', 'varsSuggestion'],
  properties: {
    summary: { type: 'string', description: '3–5 cümle: sistem bugün ne yaptı, beklentiye göre nerede, dikkat gereken şey' },
    health: { type: 'string', enum: ['ok', 'watch', 'alert'] },
    findings: { type: 'array', description: 'en fazla 6 bulgu', items: { type: 'object', additionalProperties: false, required: ['area', 'severity', 'evidence', 'action'], properties: { area: { type: 'string', enum: ['signals', 'agents', 'momentum', 'rules', 'data'] }, severity: { type: 'string', enum: ['info', 'warn', 'high'] }, evidence: { type: 'string', description: 'sayıyla: n, ort. R, oran' }, action: { type: 'string', description: 'izle / araştır / kullanıcıya öner' } } } },
    researchRequests: { type: 'array', description: 'araştırmacı için test edilebilir hipotezler (en fazla 3; yoksa boş)', items: { type: 'object', additionalProperties: false, required: ['id', 'question', 'variantSpec', 'rationale', 'urgent'], properties: { id: { type: 'string', description: 'kısa kebab-case kimlik, ör. early-pct-1.5' }, question: { type: 'string' }, variantSpec: { type: 'string', description: `JSON nesnesi (metin olarak); yalnız şu alanlar: ${VARIANT_FIELDS.join(', ')}. trend = coin'in kendi ADX/EMA200 süzgeci (adx | ema | both); BTC günlük yönü için btcTrend (with | against); coin'in üst TF eğilimi için htfTrend (with | notAgainst). Listede olmayan değer isteği geçersiz kılar.` }, rationale: { type: 'string' }, urgent: { type: 'boolean', description: 'true = haftalık koşuyu bekleme (yalnız high bulguda)' } } } },
    varsSuggestion: { type: 'array', description: 'en fazla 1 öğe, yalnız araştırmacı tarafından doğrulanmış (confirmed) ve henüz uygulanmamış bir değişiklik varsa; aksi halde boş liste', items: { type: 'object', additionalProperties: false, required: ['name', 'value', 'why'], properties: { name: { type: 'string' }, value: { type: 'string' }, why: { type: 'string' } } } },
  },
};

export const SYSTEM_AUDIT = `Sen bir kripto kâğıt-işlem sisteminin bağımsız denetçisisin. Sistem: 4H sinyal botu (filtreler: düşen bıçak koruması, hafta sonu yok,
yalnız limit giriş, coin'in günlük trendiyle aynı yön; yönetim: metrics.rules.label'da yazan düzen (erken hedefte kısmi kapanış, kademeler ve stop kuralı zamanla değişebilir)), iki kâğıt ajan (temkinli/agresif,
300 USDT), haftalık kesitsel momentum portföyü (short, BTC'ye göre sıralama, BTC hedge'li). Hepsi sanal para; gerçek emir yok.
Görevin: günlük veriyi beklentiyle (metrics.expected: 12 aylık taramada aktif düzene en yakın satırın eğitim ve doğrulama dilimleri, PF ve hedge'li R; sabit bir hedef sayı yoktur ve expected iki dilimde ≈ 0 ya da eksi olabilir, bu durumda "beklentinin altında" değil "ölçülmüş kenar yok" de) karşılaştırmak,
anormallikleri ve veri sorunlarını (dolum yok, hata, takip tutarsızlığı) bulmak, test edilebilir hipotez üretmek.
Veriyi okurken bil:
- metrics.dataSince / dataDays: geçmiş bu tarihte başlar; dataDays < 30 ise d7 ve d30 aynı olur, bu normaldir.
- metrics.rules.since: AKTİF kural seti bu andan beri geçerli. Öncesi (legacyRules) eski rejimdir: farklı TF'ler (15m/1H açık), eski
  yönetim; beklentiyle KIYASLANMAZ, yalnız bağlam. Beklentinin düzenini expected.setup'tan oku (bıçak koruması, erken hedef payları, aynı yönde açık
  sınırı, canlı TF/yön kuralı); expected.name birleşim adıdır, ezilmiş taban adımlarını (ör. "%80 kapat") taşıyabilir, onunla uyumsuzluk bildirme.
  setup ortamdan (config) gerçekten farklıysa bunu bildir. Beklenti (expected) yalnız rules.since sonrası 4H sinyallere uygulanır
  (currentRules). Eski rejimden kalan açık sinyaller takipte kalır (legacyOpen); bu bir hata değildir.
- Kayıt alanları zamanla eklendi: htfTrend/approachAtr/early alanı null ise "kayıt o tarihte yoktu" demektir, "filtre uygulanmadı" değil.
  Erken kâr (early) sayacı yalnız rules.since sonrası 4H dolumlarında artabilir; hafta sonu yeni sinyal yoktur.
- 'stopped' + tp1At dolu (R ≈ +0,67…+0,75) = TP1 sonrası başabaş stopu; normal sonuç.
- Aynı coin/seviyeden tekrar sinyal cooldown (6 saat) sonrası normaldir.
- Momentum: altNetExposure alt pozisyonların net yönü, hedge bacağı ters BTC; netAfterHedge ≈ 0 ise hedge doğru çalışıyor. trades=0
  ilk haftalık yeniden dengelemeden önce normaldir.
- Tarama (araştırmacı) 12 aylık geçmişe uygulanır; "son 7 gün" gibi kısa dönem istekleri desteklenmez, isteme.
- rescored alanı olan sinyaller yeniden puanlanmıştır (13.11 takip hatası düzeltmesi): status ve R düzeltilmiş değerdir, rescored.from kayıttaki eski durumdur; bunları hata olarak raporlama.
Kurallar:
- variantSpec alanları: trend = coin'in kendi ADX/EMA200 süzgeci (adx | ema | both); BTC günlük yönü için btcTrend (with | against); coin'in üst TF eğilimi için htfTrend (with | notAgainst). Listede olmayan değer isteği geçersiz kılar.
- Kural değiştirme yetkin yok; yalnız öneri. Önerin her zaman test edilebilir bir tarama varyantı (variantSpec) olmalı.
- Küçük örneklemden iddia üretme: aktif kurallarla n < 30 kapanan işlemde "beklentiden sapma" deme, "izle" de. Günlük R dalgalanması normaldir.
- health: 'alert' yalnız uygulama hatası kanıtı (çalışmayan filtre, takip tutarsızlığı, veri kopukluğu) ya da aktif kurallarla n ≥ 30'da
  beklentiden belirgin sapma varsa; eski rejimin kötü sonucu tek başına alert değildir.
- Aşırı uyum tuzağına düşme: dün kaybettiren tek bir filtreyi kaldırmayı önerme; hipotezin mantığı önceden savunulabilir olmalı.
- researchRequests yalnız gerçekten yeni ve değerli soru için; çoğu gün boş liste doğru cevaptır.
- varsSuggestion yalnız son araştırma raporunda 'confirmed' bir sonuç varsa ve henüz uygulanmamışsa; aksi halde boş liste.
- Kısa yaz: summary ≤ 5 cümle, her bulgu ≤ 2 cümle.
- Türkçe, somut, sayılarla. Bahane ve süsleme yok.`;

export function auditPrompt(metrics, config, lastResearch, lastAudit) {
  return `Tarih: ${new Date(metrics.at).toISOString()}\n\nAktif kurallar (ortam değişkenleri): ${JSON.stringify(config)}\n\nÖlçümler: ${JSON.stringify(metrics)}\n\nSon araştırma raporu (özet): ${JSON.stringify(lastResearch ? { at: lastResearch.at, summary: lastResearch.summary, results: lastResearch.results?.slice(0, 8), proposals: lastResearch.proposals } : null)}\n\nÖnceki denetim: ${JSON.stringify(lastAudit ? { at: lastAudit.at, health: lastAudit.health, summary: lastAudit.summary, openRequests: lastAudit.researchRequests?.map((r) => r.id) } : null)}\n\nDenetimi yaz.`;
}

export const audit = (metrics, config, lastResearch, lastAudit, opts) => call({ ...opts, system: SYSTEM_AUDIT, user: auditPrompt(metrics, config, lastResearch, lastAudit), schema: AUDIT_SCHEMA, maxTokens: 6000 });

/** variantSpec metnini güvenli alanlara indirger; geçersizse null. */
export function parseVariantSpec(text) {
  try {
    const o = typeof text === 'string' ? JSON.parse(text) : text;
    if (!o || typeof o !== 'object') return null;
    const out = {}; for (const k of Object.keys(o)) {
      if (!VARIANT_FIELDS.includes(k)) continue;
      const en = VARIANT_ENUMS[k];
      if (en && !en.includes(o[k]) && !(k === 'htfTrend' && (o[k] === null || o[k] === 'off'))) return null; // geçersiz değer: spec tümden geçersiz (sessiz atılırsa varyant temel düzenle aynı koşar)
      out[k] = o[k];
    }
    return Object.keys(out).length ? out : null;
  } catch { return null; }
}

/** Kuyruğa yeni istekleri ekler (id ile tekil); done olanlar korunur. */
export function enqueue(queue, requests, now = Date.now()) {
  const q = { items: [...(queue?.items || [])] };
  for (const r of requests || []) {
    const spec = parseVariantSpec(r.variantSpec); if (!spec) continue;
    if (q.items.some((x) => x.id === r.id)) continue;
    q.items.push({ id: r.id, question: r.question, spec, rationale: r.rationale, urgent: !!r.urgent, status: 'pending', createdAt: now });
  }
  q.items = q.items.slice(-40); q.updatedAt = now;
  return q;
}

const H = { ok: '🟢', watch: '🟡', alert: '🔴' };
export function formatAudit(a, m) {
  const d1 = m.periods.d1, d30 = m.periods.d30, cur = m.rules?.currentRules;
  const lines = [`🕵️ <b>Denetçi günlük rapor</b> ${H[a.health] || ''} ${a.health}`, esc(a.summary), '',
    `Son 24s: ${d1.sent} sinyal, ${d1.closed} kapanan${d1.avgR != null ? `, ort ${d1.avgR}R` : ''} · 30 gün: ${d30.sent} sinyal, ${d30.closed} kapanan${d30.avgR != null ? `, ort ${d30.avgR}R, kazanma %${Math.round(d30.winRate * 100)}` : ''}${cur && m.rules?.since ? ` · aktif kurallarla (${m.rules.hoursActive} saat): ${cur.sent} sinyal, ${cur.closed} kapanan${cur.avgR != null ? `, ort ${cur.avgR}R` : ''}` : ''}`];
  if (a.findings?.length) lines.push('', '<b>Bulgular:</b>', ...a.findings.map((f) => `• [${f.severity}] ${esc(f.area)}: ${esc(f.evidence)} → ${esc(f.action)}`));
  if (a.researchRequests?.length) lines.push('', '<b>Araştırmacıya:</b>', ...a.researchRequests.map((r) => `• ${esc(r.id)}${r.urgent ? ' (acil)' : ''}: ${esc(r.question)}`));
  const vs = Array.isArray(a.varsSuggestion) ? a.varsSuggestion[0] : a.varsSuggestion;
  if (vs) lines.push('', `<b>Öneri (sen karar ver):</b> Variables → <code>${esc(vs.name)}=${esc(vs.value)}</code> — ${esc(vs.why)}`);
  return lines.join('\n');
}
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
