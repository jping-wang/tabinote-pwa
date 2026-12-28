// Printable / PDF Itinerary generator (extracted from app.js for cleaner modularity)

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openPrintableItineraryWindow(trip, profile, getCityName) {
  const win = window.open('', '_blank');
  if (!win) return false;

  const hotelsHtml = (trip.hotels || []).map((h) => `
    <li><strong>${escHtml(h.name || '')}</strong>${h.jpName ? `（${escHtml(h.jpName)}）` : ''} ${h.dates ? `· ${escHtml(h.dates)}` : ''}<br/>
    <span class="muted">${escHtml(h.address || '')}${h.phone ? ` ｜ ☎ ${escHtml(h.phone)}` : ''}</span></li>`).join('');

  const daysHtml = (trip.days || []).map((d) => {
    const cityNames = (d.cities || []).map((ck) => getCityName(ck)).join('、');
    const itemsHtml = (d.items || []).length === 0
      ? '<p class="muted">（尚無安排行程）</p>'
      : `<table><tbody>${(d.items || []).map((it) => `
          <tr>
            <td class="time">${escHtml(it.time || '')}</td>
            <td class="cat">${escHtml(it.category || '')}</td>
            <td><strong>${escHtml(it.title || '')}</strong>${it.transport ? ` <span class="muted">· ${escHtml(it.transport)}</span>` : ''}${it.note ? `<div class="muted">${escHtml(it.note)}</div>` : ''}</td>
          </tr>`).join('')}</tbody></table>`;
    return `<section class="day"><h3>Day ${d.dayNumber} · ${escHtml(d.date || '')} (${escHtml(d.weekday || '')}) — ${escHtml(cityNames)}</h3>${itemsHtml}</section>`;
  }).join('');

  const emerg = trip.emergencyInfo || {};
  win.document.write(`<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>${escHtml(trip.tripTitle)} — 行程表</title>
  <style>
    body{font-family:-apple-system,BlinkMacSystemFont,"Noto Sans TC",sans-serif;color:#1f1d1a;margin:24px;line-height:1.5;}
    h1{font-size:22px;margin:0 0 4px;} .sub{color:#666;font-size:13px;margin-bottom:18px;}
    h2{font-size:15px;border-bottom:2px solid #2e5d4b;padding-bottom:4px;margin:20px 0 8px;color:#2e5d4b;}
    h3{font-size:14px;background:#f3f1eb;padding:6px 10px;border-radius:6px;margin:14px 0 6px;}
    table{width:100%;border-collapse:collapse;font-size:13px;} td{padding:5px 6px;border-bottom:1px solid #e5e2db;vertical-align:top;}
    td.time{width:52px;font-family:monospace;font-weight:700;white-space:nowrap;} td.cat{width:46px;color:#2e5d4b;font-weight:700;white-space:nowrap;}
    .muted{color:#666;font-size:12px;} ul{margin:6px 0;padding-left:18px;font-size:13px;} li{margin-bottom:6px;}
    .noprint{margin-bottom:16px;} @media print{.noprint{display:none;} body{margin:12px;}}
    .day{page-break-inside:avoid;}
  </style></head><body>
  <div class="noprint"><button onclick="window.print()" style="padding:8px 16px;font-size:14px;font-weight:700;background:#2e5d4b;color:#fff;border:none;border-radius:8px;cursor:pointer;">列印 / 另存 PDF</button></div>
  <h1>${profile.flag} ${escHtml(trip.tripTitle)}</h1>
  <div class="sub">${escHtml(trip.startDate)} ～ ${escHtml(trip.endDate)}（共 ${trip.days.length} 天）｜成員：${escHtml((trip.members || []).join('、'))}</div>
  ${hotelsHtml ? `<h2>住宿資訊</h2><ul>${hotelsHtml}</ul>` : ''}
  ${(emerg.familyContact || emerg.insuranceNote) ? `<h2>緊急聯絡資訊</h2><p style="font-size:13px;">${emerg.familyContact ? `<strong>家人聯絡：</strong>${escHtml(emerg.familyContact)}<br/>` : ''}${emerg.insuranceNote ? `<strong>保險備註：</strong>${escHtml(emerg.insuranceNote)}` : ''}</p>` : ''}
  <h2>每日行程表</h2>${daysHtml}
  </body></html>`);
  win.document.close();
  return true;
}
