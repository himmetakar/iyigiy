// Müşteri e-postaları
// E-postalar Firestore'daki "mail" koleksiyonuna yazılır; Firebase "Trigger Email from Firestore" eklentisi
// (firebase/firestore-send-email) bunları SMTP ile gönderir ve sonucu aynı belgeye (delivery alanı) yazar.
// Eklenti kurulana kadar e-postalar koleksiyonda bekler, hiçbir akış bozulmaz.
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const db = getFirestore();

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = n => '₺' + (Math.round((+n || 0) * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const no = id => '#' + id.slice(0, 6).toUpperCase();

async function queueMail(to, msg) {
  if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return;
  await db.collection('mail').add({ to, message: msg, createdAt: FieldValue.serverTimestamp() });
}

function layout(title, body, site, cta) {
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#0b0a09;font-family:Helvetica,Arial,sans-serif;color:#f2ece1">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b0a09;padding:32px 12px"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#14110c;border:1px solid #3a3122;border-radius:14px">
<tr><td style="padding:28px 32px 8px"><div style="font-family:Georgia,serif;font-style:italic;font-size:26px;color:#e8d09a">iyigiy</div></td></tr>
<tr><td style="padding:8px 32px 28px"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:26px;margin:10px 0 16px;color:#f2ece1">${title}</h1>
<div style="font-size:15px;line-height:1.7;color:#cfc6b4">${body}</div>
${cta ? `<p style="margin:26px 0 0"><a href="${site}${cta[1]}" style="display:inline-block;background:#c9a45c;color:#14110c;text-decoration:none;padding:13px 24px;border-radius:99px;font-size:13px;letter-spacing:.12em;text-transform:uppercase">${cta[0]}</a></p>` : ''}
</td></tr></table>
<p style="font-size:12px;color:#7d7566;margin-top:18px">Bu e-posta iyigiy siparişinizle ilgili bilgilendirme amacıyla gönderildi.</p>
</td></tr></table></body></html>`;
}

const ORDER_TEXT = {
  alindi: ['Siparişiniz alındı', 'Teşekkürler! Siparişiniz bize ulaştı. Paketiniz hazırlanmaya başladığında size yeniden haber vereceğiz.'],
  hazirlaniyor: ['Siparişiniz hazırlanıyor', 'Kombininizin parçaları bir araya getiriliyor. Kargoya verildiğinde haber vereceğiz.'],
  kargoda: ['Siparişiniz kargoda', 'Paketiniz yola çıktı. Kargo takip bilgisini Hesabım sayfasındaki siparişlerinizde görebilirsiniz.'],
  teslim: ['Siparişiniz teslim edildi', 'Kombininiz size ulaştı. Güle güle giyin! Bedenlerden biri olmadıysa Hesabım sayfasından değişim talebi oluşturabilirsiniz. Kombini yorumlarsanız diğer müşterilere de yol göstermiş olursunuz.'],
  iptal: ['Siparişiniz iptal edildi', 'Siparişiniz iptal edildi. Ödeme alındıysa iadesi kartınıza yapılır; bankanıza göre birkaç iş günü sürebilir.'],
  iade: ['İadeniz tamamlandı', 'İadeniz tamamlandı. Ödemeniz kartınıza iade edildi; bankanıza göre birkaç iş günü içinde hesabınıza yansır.']
};
function orderMail(id, o, status, site) {
  const [title, text] = ORDER_TEXT[status] || ['Sipariş durumunuz güncellendi', 'Siparişinizin durumu güncellendi.'];
  const rows = (o.items || []).map(i => `<tr><td style="padding:8px 0;border-bottom:1px solid #2a241a"><b style="color:#f2ece1">${esc(i.name)}</b><br>
    <span style="font-size:13px;color:#9a917f">${(i.products || []).map(p => `${esc(p.name)} (${esc(p.size)})`).join(', ')}</span></td>
    <td align="right" style="padding:8px 0;border-bottom:1px solid #2a241a;white-space:nowrap">${tl((i.products || []).reduce((s, p) => s + p.price, 0))}</td></tr>`).join('');
  const body = `<p style="margin:0 0 18px">${text}</p><p style="margin:0 0 10px;color:#9a917f;font-size:13px">Sipariş ${no(id)}${o.tracking ? ` · Kargo takip: <b style="color:#f2ece1">${esc(o.tracking)}</b>` : ''}</p>
   <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}
   <tr><td style="padding:12px 0 0">Toplam</td><td align="right" style="padding:12px 0 0;font-family:Georgia,serif;font-size:20px;color:#e8d09a">${tl(o.total)}</td></tr></table>`;
  return { subject: `${title} · ${no(id)}`, html: layout(title, body, site, ['Siparişlerim', '/hesap#siparisler']) };
}

const RETURN_TEXT = {
  talep: ['Talebiniz alındı', 'İade/değişim talebinizi aldık. İnceleyip en kısa sürede sonucunu bildireceğiz.'],
  onay: ['Talebiniz onaylandı', 'Talebiniz onaylandı. Ürünleri orijinal ambalajıyla kargoya verebilirsiniz; gönderim bilgileri Hesabım sayfasında.'],
  red: ['Talebiniz onaylanmadı', 'Talebiniz bu kez onaylanamadı. Ayrıntı için bizimle iletişime geçebilirsiniz.'],
  tamam: ['Talebiniz tamamlandı', 'İade/değişim işleminiz tamamlandı.']
};
function returnMail(id, r, site) {
  const [title, text] = RETURN_TEXT[r.status] || ['Talebiniz güncellendi', 'Talebinizin durumu güncellendi.'];
  const kind = r.type === 'iade' ? 'Kombin iadesi' : 'Beden değişimi';
  const body = `<p style="margin:0 0 14px">${text}</p><p style="margin:0;color:#9a917f;font-size:13px">${kind} · Sipariş ${no(r.orderId || id)}</p>
   ${r.note ? `<p style="margin:14px 0 0;padding:12px 14px;border-left:2px solid #c9a45c;color:#f2ece1">${esc(r.note)}</p>` : ''}`;
  return { subject: `${title} · ${kind}`, html: layout(title, body, site, ['Taleplerim', '/hesap#iadeler']) };
}

module.exports = { queueMail, orderMail, returnMail };
