'use strict';

/* ---- Yardımcılar ---- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const load = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem('ev_' + k));
    return v === null || v === undefined ? d : v;
  } catch {
    return d;
  }
};
const save = (k, v) => {
  try { localStorage.setItem('ev_' + k, JSON.stringify(v)); } catch {}
};
const getJSON = async (u, timeoutMs = 12000) => {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(u, { signal: ctrl.signal });
    if (!r.ok) throw Error(r.status);
    return await r.json();
  } finally {
    clearTimeout(tid);
  }
};

const A = window.Android;
const RING_C = 2 * Math.PI * 96;   // 603.19
const TESBIH_C = 2 * Math.PI * 95; // 596.90
const KAABA_LAT = 21.4225;
const KAABA_LON = 39.8262;

const PRAYERS = [
  ['Fajr', 'İmsak'],
  ['Sunrise', 'Güneş'],
  ['Dhuhr', 'Öğle'],
  ['Asr', 'İkindi'],
  ['Maghrib', 'Akşam'],
  ['Isha', 'Yatsı']
];
const KAZA_LIST = ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı', 'Vitir'];
const HIJRI = ['Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir', 'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'];

const PRESET_CITIES = [
  { name: 'İstanbul', lat: 41.0082, lon: 28.9784, tz: 'Europe/Istanbul' },
  { name: 'Ankara', lat: 39.9334, lon: 32.8597, tz: 'Europe/Istanbul' },
  { name: 'İzmir', lat: 38.4237, lon: 27.1428, tz: 'Europe/Istanbul' },
  { name: 'Konya', lat: 37.8746, lon: 32.4932, tz: 'Europe/Istanbul' },
  { name: 'Bursa', lat: 40.1885, lon: 29.061, tz: 'Europe/Istanbul' },
  { name: 'Antalya', lat: 36.8969, lon: 30.7133, tz: 'Europe/Istanbul' },
  { name: 'Mekke', lat: 21.4225, lon: 39.8262, tz: 'Asia/Riyadh' },
  { name: 'Medine', lat: 24.4672, lon: 39.6111, tz: 'Asia/Riyadh' },
  { name: 'Kudüs', lat: 31.7683, lon: 35.2137, tz: 'Asia/Jerusalem' }
];

/* Sabit SVG ikonlar (kullanıcı girdisi içermez) */
const ICONS = {
  Fajr: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v2M5.6 5.6l1.4 1.4M18.4 5.6 17 7M4 17h16M7 17a5 5 0 0 1 10 0"/></svg>',
  Sunrise: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v4M5 10l1.5 1.5M19 10l-1.5 1.5M2 18h20M7 18a5 5 0 0 1 10 0"/><path d="m9 6 3-3 3 3"/></svg>',
  Dhuhr: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  Asr: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 10V3M5.2 10.2 3.8 8.8M18.8 10.2l1.4-1.4M2 18h20"/><path d="M8 18a4 4 0 0 1 8 0"/></svg>',
  Maghrib: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 10V6M4 17h16M7 17a5 5 0 0 1 10 0M6 21h12"/><path d="m9 11 3 3 3-3"/></svg>',
  Isha: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14.5 3a7 7 0 1 0 6.5 9.5A8 8 0 0 1 14.5 3Z"/><path d="M18 4v2M17 5h2"/></svg>',
  bellOn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a2 2 0 0 0-2 2v.3C7.2 5.1 5 7.8 5 11v4l-2 2v1h18v-1l-2-2v-4c0-3.2-2.2-5.9-5-6.7V4a2 2 0 0 0-2-2zm-2 17a2 2 0 1 0 4 0h-4z"/></svg>',
  bellOff: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M13.73 21a2 2 0 0 1-3.46 0M18.63 13A17.89 17.89 0 0 1 18 8M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14M18 8a6 6 0 0 0-9.33-5M2 2l20 20"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 2h12a2 2 0 0 1 2 2v18l-8-4-8 4V4a2 2 0 0 1 2-2z"/></svg>',
  bookmarkFill: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 2h12a2 2 0 0 1 2 2v18l-8-4-8 4V4a2 2 0 0 1 2-2z"/></svg>',
  starBadge: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55"><rect x="8" y="8" width="24" height="24" rx="2"/><rect x="8" y="8" width="24" height="24" rx="2" transform="rotate(45 20 20)"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/></svg>',
  rain: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M8 19v2M12 17v4M16 19v2"/></svg>',
  snow: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 17.5A4.5 4.5 0 0 0 17.5 9h-1.8A7 7 0 1 0 4 14.9M8 18h.01M12 20h.01M16 18h.01"/></svg>',
  storm: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 .5 8.9M13 12l-3 5h4l-3 5"/></svg>'
};

const svgSpan = (key, cls) => {
  const s = document.createElement('span');
  if (cls) s.className = cls;
  s.innerHTML = ICONS[key] || '';
  return s;
};

/* ---- Uygulama Durumu ---- */
const S = {
  loc: load('loc', { lat: 41.0082, lon: 28.9784, name: 'İstanbul', tz: 'Europe/Istanbul' }),
  method: String(load('method', '13')),
  alerts: load('alerts', { Fajr: true, Sunrise: false, Dhuhr: true, Asr: true, Maghrib: true, Isha: true }),
  offsets: load('offsets', { Fajr: 0, Sunrise: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 }),
  pre: String(load('pre', '10')),
  tone: load('tone', 'cift'),
  theme: load('theme', 'auto'),
  kaza: load('kaza', {}),
  kazaToday: load('kazaToday', { date: '', count: 0 }),
  rem: load('rem', []),
  world: load('world', [
    { name: 'Mekke', tz: 'Asia/Riyadh', lat: 21.4225, lon: 39.8262 },
    { name: 'Londra', tz: 'Europe/London', lat: 51.5072, lon: -0.1276 },
    { name: 'New York', tz: 'America/New_York', lat: 40.7128, lon: -74.006 }
  ]),
  arSize: load('arSize', 27),
  trSize: load('trSize', 15),
  rmode: load('rmode', 'mushaf'),
  tesbih: load('tesbih', { preset: 0, count: 0, lap: 0, total: 0 })
};

let days = [];
let lastSync = '';
let currentTab = 'vakit';
let currentSurah = 0;
let currentPage = 0;
let readerSource = 'surah'; // 'surah' | 'page'
let lastLoadedSurahData = null;
let lastLoadedPageData = null;
let activeSheetAyah = null;
let cachedSurahs = new Set();
let dailyVerseObj = null;
let minVerseOffset = 0;

/* ---- Toast & Haptics & Share ---- */
const toast = m => {
  const t = $('#toast');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 3200);
};
const haptic = (ms = 22) => {
  try {
    if (A && A.vibrate) A.vibrate(ms);
    else navigator.vibrate?.(ms);
  } catch {}
};
const copyText = async text => {
  try {
    await navigator.clipboard.writeText(text);
    toast('Panoya kopyalandı');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.append(ta);
    ta.select();
    try { document.execCommand('copy'); toast('Panoya kopyalandı'); }
    catch { toast('Kopyalanamadı'); }
    ta.remove();
  }
};
const shareText = text => {
  if (A && A.shareText) A.shareText(text);
  else if (navigator.share) navigator.share({ text }).catch(() => {});
  else copyText(text);
};

/* ---- Güvenli Zaman Biçimlendirici ---- */
const safeTz = tz => {
  try {
    new Intl.DateTimeFormat('tr-TR', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  }
};
const fmt = (d, o, tz = S.loc.tz) =>
  new Intl.DateTimeFormat('tr-TR', { timeZone: safeTz(tz), ...o }).format(d);
const hm = (d, tz = S.loc.tz) => fmt(d, { hour: '2-digit', minute: '2-digit' }, tz);
const dayKey = (d, tz = S.loc.tz) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: safeTz(tz), year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/* ---- Tema ---- */
function applyTheme(theme) {
  S.theme = theme;
  save('theme', theme);
  document.documentElement.dataset.theme = theme;
  $$('#themePicker button').forEach(b => b.classList.toggle('on', b.dataset.theme === theme));
  const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'auto' && sysDark);
  if (A && A.setSystemBars) A.setSystemBars(isDark);
}
window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener('change', () => {
  if (S.theme === 'auto') applyTheme('auto');
});

/* ---- Native Alarm Senkronizasyonu ---- */
function adjustedTime(ms, prayerKey) {
  const off = Number(S.offsets[prayerKey] || 0);
  return ms + off * 60000;
}

function syncNative() {
  if (!A || !days.length) return;
  try { A.saveCity?.(S.loc.name); } catch {}
  const now = Date.now();
  const list = [];
  for (const d of days) {
    for (const [k, n] of PRAYERS) {
      const at = adjustedTime(d.t[k], k);
      if (at > now) {
        list.push({
          at,
          name: n,
          title: `${n} vakti girdi`,
          body: `${S.loc.name} · ${hm(at)}`,
          time: hm(at),
          notify: !!S.alerts[k],
          ezan: k !== 'Sunrise',
          prayer: true
        });
      }
      const preMin = +S.pre || 0;
      const p = at - preMin * 60000;
      if (preMin && S.alerts[k] && p > now) {
        list.push({
          at: p,
          title: `${n} vaktine ${preMin} dk kaldı`,
          body: `${S.loc.name} · Vakit: ${hm(at)}`,
          pre: true,
          notify: true
        });
      }
    }
  }
  for (const r of S.rem) {
    if (r.enabled === false) continue;
    const [h, m] = (r.time || '08:00').split(':').map(Number);
    for (let i = 0; i < 30; i++) {
      const t = new Date();
      t.setDate(t.getDate() + i);
      t.setHours(h, m, 0, 0);
      if (+t > now) {
        list.push({ at: +t, title: 'Hatırlatma', body: r.text, notify: true });
      }
    }
  }
  list.sort((a, b) => a.at - b.at);
  const json = JSON.stringify(list.slice(0, 440));
  if (json !== lastSync) {
    lastSync = json;
    A.schedule(json);
  }
}

/* ---- Vakitler ---- */
let req = 0;
async function loadTimes() {
  const id = ++req;
  const key = [S.loc.lat.toFixed(2), S.loc.lon.toFixed(2), S.method, dayKey(new Date()).slice(0, 7)].join('|');
  const cached = load('times', null);
  days = cached && cached.key === key ? cached.days : [];
  render();
  try {
    const [y, m] = dayKey(new Date()).split('-').map(Number);
    const next = m === 12 ? [y + 1, 1] : [y, m + 1];
    const res = await Promise.all([
      [y, m],
      next
    ].map(([a, b]) => getJSON(`https://api.aladhan.com/v1/calendar/${a}/${b}?latitude=${S.loc.lat}&longitude=${S.loc.lon}&method=${S.method}&iso8601=true`)));
    if (id !== req) return;
    days = res.flatMap(r => r.data).map(d => {
      const hmNum = d.date.hijri.month.number;
      return {
        date: d.date.gregorian.date.split('-').reverse().join('-'),
        hijriDay: Number(d.date.hijri.day),
        hijriMonth: hmNum,
        hijriYear: Number(d.date.hijri.year),
        hijri: `${d.date.hijri.day} ${HIJRI[(hmNum - 1 + 12) % 12]} ${d.date.hijri.year}`,
        t: Object.fromEntries(PRAYERS.map(([k]) => [k, Date.parse(d.timings[k].split(' ')[0])]))
      };
    });
    const tz = res[0]?.data?.[0]?.meta?.timezone;
    if (tz) S.loc.tz = safeTz(tz);
    save('loc', S.loc);
    save('times', { key, days });
    $('#err').hidden = true;
  } catch {
    if (id !== req) return;
    $('#err').textContent = days.length
      ? 'Çevrimdışı mod: kayıtlı vakitler gösteriliyor.'
      : 'Vakitler alınamadı. İnternet bağlantınızı kontrol edip yenileyin.';
    $('#err').hidden = false;
  }
  render();
}

const today = () => days.find(d => d.date === dayKey(new Date()));

function prayerTimeline() {
  const now = Date.now();
  let prev = null;
  let next = null;
  for (const d of days) {
    for (const [k, n] of PRAYERS) {
      const at = adjustedTime(d.t[k], k);
      if (at <= now) prev = { k, n, at };
      else if (!next) { next = { k, n, at }; break; }
    }
    if (next) break;
  }
  return { prev, next };
}

function renderHijriEvents(d) {
  const card = $('#hijriEventsCard');
  const ul = $('#hijriEvents');
  if (!d || !days.length) { card.hidden = true; return; }
  const special = [
    { m: 1, day: 1, name: 'Hicri Yılbaşı' },
    { m: 1, day: 10, name: 'Aşure Günü' },
    { m: 3, day: 12, name: 'Mevlid Kandili' },
    { m: 7, day: 1, name: 'Üç Ayların Başlangıcı' },
    { m: 7, day: 27, name: 'Miraç Kandili' },
    { m: 8, day: 15, name: 'Berat Kandili' },
    { m: 9, day: 1, name: 'Ramazan Başlangıcı' },
    { m: 9, day: 27, name: 'Kadir Gecesi' },
    { m: 10, day: 1, name: 'Ramazan Bayramı' },
    { m: 12, day: 9, name: 'Arefe Günü' },
    { m: 12, day: 10, name: 'Kurban Bayramı' }
  ];
  const todayIdx = days.findIndex(x => x.date === d.date);
  const upcoming = [];
  for (let i = todayIdx; i < days.length && i >= 0; i++) {
    const x = days[i];
    const hit = special.find(s => s.m === x.hijriMonth && s.day === x.hijriDay);
    if (hit) upcoming.push({ name: hit.name, daysLeft: i - todayIdx, date: x.hijri });
  }
  if (!upcoming.length) { card.hidden = true; return; }
  card.hidden = false;
  ul.replaceChildren(...upcoming.slice(0, 3).map(ev => {
    const li = el('li');
    const left = el('div');
    left.append(el('strong', ev.name), el('div', ev.date, 'muted small'));
    const badge = el('span', ev.daysLeft === 0 ? 'Bugün' : `${ev.daysLeft} gün`, 'badge-soft' + (ev.daysLeft === 0 ? ' ok' : ''));
    li.append(left, badge);
    return li;
  }));
}

function render() {
  syncNative();
  $('#placeName').textContent = S.loc.name;
  const d = today();
  const { next } = prayerTimeline();
  const now = Date.now();
  const ul = $('#times');
  ul.replaceChildren();

  $('#dateline').textContent = fmt(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('#hijriLine').textContent = d ? d.hijri : '';
  $('#clockDay').textContent = fmt(new Date(), { day: 'numeric', month: 'short' });

  if (!d) {
    $('#nextName').textContent = 'Vakitler yükleniyor…';
    $('#count').textContent = '--:--:--';
    $('#nextTimeHint').textContent = 'Bekleniyor';
    $('#chipImsak').textContent = '--:--';
    $('#chipGunes').textContent = '--:--';
    $('#chipIftar').textContent = '--:--';
    return;
  }

  $('#chipImsak').textContent = hm(adjustedTime(d.t.Fajr, 'Fajr'));
  $('#chipGunes').textContent = hm(adjustedTime(d.t.Sunrise, 'Sunrise'));
  $('#chipIftar').textContent = hm(adjustedTime(d.t.Maghrib, 'Maghrib'));

  for (const [k, name] of PRAYERS) {
    const at = adjustedTime(d.t[k], k);
    const isNext = next && at === next.at;
    const isPassed = at <= now;
    const li = el('li', null, 'prayer-row' + (isNext ? ' next' : isPassed ? ' passed' : ''));

    const left = el('div', null, 'prayer-left');
    left.append(svgSpan(k, 'prayer-ico'));
    const txt = el('div');
    txt.append(el('span', name, 'prayer-name'));
    const subLabel = isNext ? 'Sıradaki vakit' : isPassed ? 'Geçti' : (S.offsets[k] ? `${S.offsets[k] > 0 ? '+' : ''}${S.offsets[k]} dk ayar` : 'Yaklaşıyor');
    txt.append(el('span', subLabel, 'prayer-sub'));
    left.append(txt);

    const right = el('div', null, 'prayer-right');
    right.append(el('span', hm(at), 'prayer-time'));
    const bell = document.createElement('button');
    bell.type = 'button';
    bell.className = 'bell-btn' + (S.alerts[k] ? ' on' : '');
    bell.setAttribute('aria-label', `${name} bildirimi ${S.alerts[k] ? 'açık' : 'kapalı'}`);
    bell.innerHTML = S.alerts[k] ? ICONS.bellOn : ICONS.bellOff;
    bell.onclick = () => {
      S.alerts[k] = !S.alerts[k];
      save('alerts', S.alerts);
      syncNative();
      renderAlerts();
      render();
      haptic(15);
      toast(`${name} bildirimi ${S.alerts[k] ? 'açıldı' : 'kapatıldı'}`);
    };
    right.append(bell);

    li.append(left, right);
    ul.append(li);
  }
  renderHijriEvents(d);
}

/* ---- Hava Durumu ---- */
const weatherInfo = c => {
  if (c === 0) return { label: 'Açık', icon: 'sun' };
  if (c <= 2) return { label: 'Az bulutlu', icon: 'sun' };
  if (c <= 3) return { label: 'Bulutlu', icon: 'cloud' };
  if (c <= 48) return { label: 'Sisli', icon: 'cloud' };
  if (c <= 67) return { label: 'Yağmurlu', icon: 'rain' };
  if (c <= 77) return { label: 'Karlı', icon: 'snow' };
  if (c <= 82) return { label: 'Sağanak', icon: 'rain' };
  if (c <= 86) return { label: 'Kar sağanağı', icon: 'snow' };
  return { label: 'Fırtına', icon: 'storm' };
};

async function loadWeather() {
  const box = $('#weather');
  try {
    const w = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${S.loc.lat}&longitude=${S.loc.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5`);
    const info = weatherInfo(w.current.weather_code);
    const head = el('div', null, 'card-head');
    head.append(el('h2', 'Hava Durumu'), el('span', info.label, 'badge-soft'));

    const nowRow = el('div', null, 'weather-now');
    const main = el('div', null, 'weather-main');
    main.append(svgSpan(info.icon, 'badge-soft ok'), el('div', `${Math.round(w.current.temperature_2m)}°`, 'weather-temp'));
    const meta = el('div', null, 'weather-meta');
    meta.append(
      el('div', `Hissedilen ${Math.round(w.current.apparent_temperature)}°`),
      el('div', `Nem %${Math.round(w.current.relative_humidity_2m)} · Rüzgâr ${Math.round(w.current.wind_speed_10m)} km/s`)
    );
    nowRow.append(main, meta);

    const strip = el('div', null, 'forecast-strip');
    const wTz = w.timezone || S.loc.tz;
    w.daily.time.forEach((t, i) => {
      const f = weatherInfo(w.daily.weather_code[i]);
      const dEl = el('div', null, 'fc-day');
      const dayLbl = i === 0 ? 'Bugün' : fmt(new Date(t + 'T12:00:00Z'), { weekday: 'short' }, wTz);
      dEl.append(
        el('div', dayLbl, 'muted'),
        svgSpan(f.icon, 'fc-ico'),
        el('div', `${Math.round(w.daily.temperature_2m_max[i])}°`, 'fc-hi'),
        el('div', `${Math.round(w.daily.temperature_2m_min[i])}°`, 'fc-lo')
      );
      strip.append(dEl);
    });
    box.replaceChildren(head, nowRow, strip);
  } catch {
    const head = el('div', null, 'card-head');
    head.append(el('h2', 'Hava Durumu'));
    box.replaceChildren(head, el('p', 'Hava durumu bilgisi şu anda alınamadı.', 'muted small'));
  }
}

/* ---- Günün & Dakikalık Ayeti ---- */
const NAMES = "Fâtiha,Bakara,Âl-i İmrân,Nisâ,Mâide,En'âm,A'râf,Enfâl,Tevbe,Yûnus,Hûd,Yûsuf,Ra'd,İbrâhîm,Hicr,Nahl,İsrâ,Kehf,Meryem,Tâhâ,Enbiyâ,Hac,Mü'minûn,Nûr,Furkân,Şuarâ,Neml,Kasas,Ankebût,Rûm,Lokmân,Secde,Ahzâb,Sebe',Fâtır,Yâsîn,Sâffât,Sâd,Zümer,Mü'min,Fussilet,Şûrâ,Zuhruf,Duhân,Câsiye,Ahkâf,Muhammed,Fetih,Hucurât,Kâf,Zâriyât,Tûr,Necm,Kamer,Rahmân,Vâkıa,Hadîd,Mücâdele,Haşr,Mümtehine,Saf,Cuma,Münâfikûn,Teğâbün,Talâk,Tahrîm,Mülk,Kalem,Hâkka,Meâric,Nûh,Cin,Müzzemmil,Müddessir,Kıyâme,İnsân,Mürselât,Nebe',Nâziât,Abese,Tekvîr,İnfitâr,Mutaffifîn,İnşikâk,Bürûc,Târık,A'lâ,Gâşiye,Fecr,Beled,Şems,Leyl,Duhâ,İnşirâh,Tîn,Alak,Kadr,Beyyine,Zilzâl,Âdiyât,Kâria,Tekâsür,Asr,Hümeze,Fîl,Kureyş,Mâûn,Kevser,Kâfirûn,Nasr,Tebbet,İhlâs,Felak,Nâs".split(',');
const NAMES_AR = "الفاتحة,البقرة,آل عمران,النساء,المائدة,الأنعام,الأعراف,الأنفال,التوبة,يونس,هود,يوسف,الرعد,إبراهيم,الحجر,النحل,الإسراء,الكهف,مريم,طه,الأنبياء,الحج,المؤمنون,النور,الفرقان,الشعراء,النمل,القصص,العنكبوت,الروم,لقمان,السجدة,الأحزاب,سبأ,فاطر,يس,الصافات,ص,الزمر,غافر,فصلت,الشورى,الزخرف,الدخان,الجاثية,الأحقاف,محمد,الفتح,الحجرات,ق,الذاريات,الطور,النجم,القمر,الرحمن,الواقعة,الحديد,المجادلة,الحشر,الممتحنة,الصف,الجمعة,المنافقون,التغابن,الطلاق,التحريم,الملك,القلم,الحاقة,المعارج,نوح,الجن,المزمل,المدثر,القيامة,الإنسان,المرسلات,النبأ,النازعات,عبس,التكوير,الانفطار,المطففين,الانشقاق,البروج,الطارق,الأعلى,الغاشية,الفجر,البلد,الشمس,الليل,الضحى,الشرح,التين,العلق,القدر,البينة,الزلزلة,العاديات,القارعة,التكاثر,العصر,الهمزة,الفيل,قريش,الماعون,الكوثر,الكافرون,النصر,المسد,الإخلاص,الفلق,الناس".split(',');
const AYAH_COUNTS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const MEDENI = new Set([2,3,4,5,8,9,13,22,24,33,47,48,49,55,57,58,59,60,61,62,63,64,65,66,76,98,99,110]);
const SURAH_PAGES = [1,2,50,77,106,128,151,177,187,208,221,235,249,255,262,267,282,293,305,312,322,332,342,350,359,367,377,385,396,404,411,415,418,428,434,440,446,453,458,467,477,483,489,496,499,502,507,511,515,518,520,523,526,528,531,534,537,542,545,549,551,553,554,556,558,560,562,564,566,568,570,572,574,575,577,578,580,582,583,585,586,587,587,589,590,591,591,592,593,594,595,595,596,596,597,597,598,598,599,599,600,600,601,601,601,602,602,602,603,603,603,604,604,604];
const toArabicDigits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const VERSES = ['2:152','2:153','2:186','2:286','3:139','3:159','8:46','9:51','12:87','13:28','14:7','16:97','16:128','20:46','29:69','39:53','40:60','47:7','50:16','57:4','65:2','65:3','93:3','93:5','94:5','94:6'];

async function loadVerse(ref, box, onReady) {
  try {
    let v = load('v' + ref, null);
    if (!v) {
      const r = await getJSON(`https://api.alquran.cloud/v1/ayah/${ref}/editions/quran-uthmani,tr.diyanet`);
      v = { ar: r.data[0].text, tr: r.data[1].text, s: +ref.split(':')[0], ref };
      save('v' + ref, v);
    }
    box.replaceChildren(
      el('div', v.ar, 'ar'),
      el('p', v.tr),
      el('div', `${NAMES[v.s - 1]} Sûresi · ${ref}`, 'muted small')
    );
    if (onReady) onReady(v);
  } catch {
    const retry = el('button', 'Tekrar Dene', 'chip-btn');
    retry.type = 'button';
    retry.onclick = () => loadVerse(ref, box, onReady);
    box.replaceChildren(el('p', 'Ayet yüklemek için internet bağlantısı gerekiyor.', 'muted small'), retry);
  }
}

let lastMin, lastDay;
function verses(forceMin = false) {
  const now = Date.now();
  const m = Math.floor(now / 60000);
  const d = dayKey(new Date());
  if (forceMin || m !== lastMin) {
    lastMin = m;
    loadVerse(VERSES[(m + minVerseOffset) % VERSES.length], $('#minute'));
  }
  if (d !== lastDay) {
    lastDay = d;
    loadVerse(VERSES[Math.floor(Date.parse(d) / 864e5) % VERSES.length], $('#daily'), v => { dailyVerseObj = v; });
  }
}
$('#nextMinVerse').onclick = () => { minVerseOffset++; verses(true); haptic(12); };
$('#copyDaily').onclick = () => {
  if (!dailyVerseObj) return toast('Ayet henüz yüklenmedi');
  copyText(`${dailyVerseObj.ar}\n\n"${dailyVerseObj.tr}"\n— ${NAMES[dailyVerseObj.s - 1]} ${dailyVerseObj.ref}`);
};
$('#shareDaily').onclick = () => {
  if (!dailyVerseObj) return toast('Ayet henüz yüklenmedi');
  shareText(`${dailyVerseObj.ar}\n\n"${dailyVerseObj.tr}"\n— ${NAMES[dailyVerseObj.s - 1]} ${dailyVerseObj.ref}`);
};

/* ---- Kur'an & IndexedDB ---- */
function idb() {
  return idb.p ??= new Promise((ok, no) => {
    const r = indexedDB.open('ezan', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
const dbOp = async (mode, fn) => {
  const db = await idb();
  return new Promise((ok, no) => {
    const q = fn(db.transaction('kv', mode).objectStore('kv'));
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
};
const dbGet = k => dbOp('readonly', s => s.get(k)).catch(() => null);
const dbPut = (k, v) => dbOp('readwrite', s => s.put(v, k)).catch(() => {});
const dbKeys = () => dbOp('readonly', s => s.getAllKeys()).catch(() => []);
const zipAyahs = (a, b, fallbackSurah) => a.map((x, i) => ({
  ar: x.text,
  tr: b[i].text,
  s: x.surah?.number || fallbackSurah || 1,
  a: x.numberInSurah || (i + 1),
  page: x.page || 0,
  juz: x.juz || 0
}));

async function refreshCachedSurahs() {
  const keys = await dbKeys();
  cachedSurahs = new Set(keys.filter(k => typeof k === 'string' && /^s\d+$/.test(k)).map(k => +k.slice(1)));
  if (cachedSurahs.size >= 114) {
    $('#dl').textContent = 'Çevrimdışı Hazır ✓';
    $('#dl').disabled = true;
  } else if (cachedSurahs.size > 0) {
    $('#dl').textContent = `Tümünü İndir (${cachedSurahs.size}/114)`;
  }
  surahList();
}

function normalizeTr(s) {
  return s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '');
}

function surahList() {
  const rawQ = $('#q').value;
  $('#qClear').hidden = !rawQ;
  const q = normalizeTr(rawQ);
  const items = NAMES.map((n, i) => [n, i + 1])
    .filter(([n, i]) => (normalizeTr(n) + ' ' + i).includes(q))
    .map(([n, i]) => {
      const li = el('li');
      const num = el('div', null, 'surah-num');
      num.innerHTML = ICONS.starBadge;
      num.append(el('span', String(i)));

      const info = el('div', null, 'surah-info');
      const nameRow = el('div', n, 'surah-name');
      if (cachedSurahs.has(i)) nameRow.append(el('span', '', 'offline-dot'));
      const meta = `${MEDENI.has(i) ? 'Medenî' : 'Mekkî'} · ${AYAH_COUNTS[i - 1]} ayet · Syf. ${SURAH_PAGES[i - 1]}`;
      info.append(nameRow, el('div', meta, 'surah-meta'));

      li.append(num, info, el('span', NAMES_AR[i - 1], 'surah-ar'));
      li.onclick = () => openSurah(i);
      return li;
    });

  if (!items.length) {
    $('#surahs').replaceChildren(el('li', 'Aramanızla eşleşen sûre bulunamadı.', 'empty-state'));
  } else {
    $('#surahs').replaceChildren(...items);
  }

  const last = load('last', null);
  $('#resume').hidden = !last;
  if (last) {
    const pg = last.p ? ` · Syf. ${last.p}` : '';
    $('#resumeLabel').textContent = `${NAMES[last.s - 1]} Sûresi · ${last.a}. ayet${pg}`;
    $('#resume').onclick = () => last.mode === 'page' && last.p ? openPage(last.p, last.s, last.a) : openSurah(last.s, last.a);
    $('#pageInput').placeholder = String(last.p || 1);
  }
}

function stripLeadingBismillah(arText, surahNum, ayahNum) {
  if (surahNum === 1 || surahNum === 9 || ayahNum !== 1) return arText;
  const cleaned = arText
    .replace(/^\uFEFF?\s*بِسْمِ\s+اللّٰهِ\s+الرَّحْمٰنِ\s+الرَّحِيمِ\s*/, '')
    .replace(/^\uFEFF?\s*بِسۡمِ\s+ٱللَّهِ\s+ٱلرَّحۡمَـٰنِ\s+ٱلرَّحِيمِ\s*/, '');
  return cleaned.trim() ? cleaned : arText;
}

function applyReaderPrefs() {
  if (!['mushaf', 'meal', 'both'].includes(S.rmode)) S.rmode = 'mushaf';
  document.documentElement.style.setProperty('--ar-size', S.arSize + 'px');
  document.documentElement.style.setProperty('--tr-size', S.trSize + 'px');
  $$('.reader-modes button').forEach(b => b.classList.toggle('on', b.dataset.rmode === S.rmode));
  $('#mushafHint').hidden = S.rmode === 'both';
  $('#mushafHint').textContent = S.rmode === 'mushaf'
    ? 'Mealini görmek veya işaretlemek için herhangi bir ayete dokunun.'
    : 'Arapça aslını görmek veya işaretlemek için ayete dokunun.';
}

function openAyahSheet(ayahObj, domNode) {
  activeSheetAyah = ayahObj;
  $$('#ayahs .selected').forEach(e => e.classList.remove('selected'));
  if (domNode) domNode.classList.add('selected');

  const sName = NAMES[ayahObj.s - 1];
  const last = load('last', null);
  const isMarked = last && last.s === ayahObj.s && last.a === ayahObj.a;

  $('#asTitle').textContent = `${sName} Sûresi · ${ayahObj.a}. Ayet`;
  const parts = [];
  if (ayahObj.juz) parts.push(`${ayahObj.juz}. Cüz`);
  if (ayahObj.page) parts.push(`Sayfa ${ayahObj.page}`);
  $('#asMeta').textContent = parts.join(' · ') || `${ayahObj.s}:${ayahObj.a}`;
  $('#asAr').textContent = stripLeadingBismillah(ayahObj.ar, ayahObj.s, ayahObj.a);
  $('#asTr').textContent = ayahObj.tr;
  $('#asMark').textContent = isMarked ? 'İşaretli ✓' : 'Burada Kaldım';
  $('#ayahSheet').hidden = false;
  haptic(10);
}

function closeAyahSheet() {
  $('#ayahSheet').hidden = true;
  $$('#ayahs .selected').forEach(e => e.classList.remove('selected'));
  activeSheetAyah = null;
}

$('#closeAyahSheet').onclick = closeAyahSheet;
$('#ayahSheet').onclick = e => { if (e.target.id === 'ayahSheet') closeAyahSheet(); };
$('#asMark').onclick = () => {
  if (!activeSheetAyah) return;
  const o = activeSheetAyah;
  save('last', { s: o.s, a: o.a, p: o.page || SURAH_PAGES[o.s - 1], mode: readerSource });
  $$('#ayahs .marked').forEach(e => e.classList.remove('marked'));
  const target = $(`#ayahs [data-ref="${o.s}:${o.a}"]`);
  if (target) target.classList.add('marked');
  $('#asMark').textContent = 'İşaretli ✓';
  haptic(18);
  toast(`${NAMES[o.s - 1]} ${o.a}. ayet işaretlendi`);
};
$('#asCopy').onclick = () => {
  if (!activeSheetAyah) return;
  const o = activeSheetAyah;
  copyText(`${stripLeadingBismillah(o.ar, o.s, o.a)}\n\n${o.a}. ${o.tr}\n— ${NAMES[o.s - 1]} Sûresi`);
};
$('#asShare').onclick = () => {
  if (!activeSheetAyah) return;
  const o = activeSheetAyah;
  shareText(`${stripLeadingBismillah(o.ar, o.s, o.a)}\n\n${o.a}. ${o.tr}\n— ${NAMES[o.s - 1]} Sûresi`);
};

function makeSurahBanner(surahNum) {
  const b = el('div', null, 'mushaf-surah-banner');
  b.append(
    el('div', `سُورَةُ ${NAMES_AR[surahNum - 1]}`, 'mushaf-surah-ar'),
    el('div', `${surahNum}. ${NAMES[surahNum - 1]} Sûresi · ${MEDENI.has(surahNum) ? 'Medenî' : 'Mekkî'} · ${AYAH_COUNTS[surahNum - 1]} ayet`, 'mushaf-surah-tr')
  );
  return b;
}

function renderAyahsIntoView(ayahs, atRef) {
  const box = $('#ayahs');
  const last = load('last', null);
  applyReaderPrefs();

  if (S.rmode === 'both') {
    const cards = [];
    let lastSurahSeen = 0;
    for (const v of ayahs) {
      if (v.s !== lastSurahSeen && v.a === 1) {
        cards.push(makeSurahBanner(v.s));
        if (v.s !== 1 && v.s !== 9) cards.push(el('div', 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ', 'mushaf-bismillah'));
      }
      lastSurahSeen = v.s;
      const isMarked = last && last.s === v.s && last.a === v.a;
      const card = el('div', null, 'ayah-card' + (isMarked ? ' marked' : ''));
      card.dataset.ref = `${v.s}:${v.a}`;
      const top = el('div', null, 'ayah-top');
      top.append(el('span', `${v.a}`, 'ayah-num'));

      const acts = el('div', null, 'ayah-actions');
      const bm = el('button', null, 'icon-btn bm-btn');
      bm.type = 'button';
      bm.setAttribute('aria-label', 'Burada kaldım olarak işaretle');
      bm.innerHTML = isMarked ? ICONS.bookmarkFill : ICONS.bookmark;
      bm.style.color = isMarked ? 'var(--gold)' : '';
      bm.onclick = () => {
        save('last', { s: v.s, a: v.a, p: v.page || SURAH_PAGES[v.s - 1], mode: readerSource });
        $$('#ayahs .ayah-card').forEach(c => c.classList.remove('marked'));
        $$('#ayahs .bm-btn').forEach(b => { b.innerHTML = ICONS.bookmark; b.style.color = ''; });
        card.classList.add('marked');
        bm.innerHTML = ICONS.bookmarkFill;
        bm.style.color = 'var(--gold)';
        haptic(18);
        toast(`${NAMES[v.s - 1]} ${v.a}. ayet işaretlendi`);
      };
      const cp = el('button', null, 'icon-btn');
      cp.type = 'button'; cp.setAttribute('aria-label', 'Ayeti kopyala'); cp.innerHTML = ICONS.copy;
      cp.onclick = () => copyText(`${stripLeadingBismillah(v.ar, v.s, v.a)}\n\n${v.a}. ${v.tr}\n— ${NAMES[v.s - 1]} Sûresi`);
      const sh = el('button', null, 'icon-btn');
      sh.type = 'button'; sh.setAttribute('aria-label', 'Ayeti paylaş'); sh.innerHTML = ICONS.share;
      sh.onclick = () => shareText(`${stripLeadingBismillah(v.ar, v.s, v.a)}\n\n${v.a}. ${v.tr}\n— ${NAMES[v.s - 1]} Sûresi`);
      acts.append(bm, cp, sh);
      top.append(acts);
      card.append(top, el('div', stripLeadingBismillah(v.ar, v.s, v.a), 'ayah-ar'), el('p', v.tr, 'ayah-tr'));
      cards.push(card);
    }
    box.replaceChildren(...cards);
  } else {
    // Sayfa bazlı grupla (eski önbellekte page yoksa tek bir kesintisiz Mushaf sayfasında göster)
    const groups = [];
    for (const v of ayahs) {
      const pKey = v.page || (readerSource === 'surah' ? SURAH_PAGES[v.s - 1] : 0);
      if (!groups.length || groups[groups.length - 1].page !== pKey) {
        groups.push({ page: pKey, juz: v.juz || 0, surah: v.s, items: [] });
      }
      groups[groups.length - 1].items.push(v);
    }

    const pages = groups.map(grp => {
      const pageEl = el('article', null, 'mushaf-page');
      const inner = el('div', null, 'mushaf-inner');

      // Sayfa üst başlığı (Cüz + Sûre adı)
      const head = el('div', null, 'mushaf-page-head');
      const juzLbl = grp.juz ? `${grp.juz}. Cüz` : (readerSource === 'surah' ? `${NAMES[grp.surah - 1]}` : '');
      head.append(el('span', juzLbl), el('span', NAMES_AR[grp.surah - 1], 'ar-head'));
      inner.append(head);

      // Akış blokları: yeni sûre başladığında başlık bandı + Besmele + kesintisiz ayet akışı
      let flow = null;
      const flushFlow = () => {
        if (flow && flow.childNodes.length) inner.append(flow);
        flow = null;
      };

      for (const v of grp.items) {
        if (v.a === 1) {
          flushFlow();
          inner.append(makeSurahBanner(v.s));
          if (v.s !== 1 && v.s !== 9) {
            inner.append(el('div', 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ', 'mushaf-bismillah'));
          }
        }
        if (!flow) flow = el('div', null, S.rmode === 'mushaf' ? 'mushaf-text' : 'mushaf-meal-text');

        const isMarked = last && last.s === v.s && last.a === v.a;
        const span = el('span', null, (S.rmode === 'mushaf' ? 'mushaf-ayah' : 'meal-ayah') + (isMarked ? ' marked' : ''));
        span.dataset.ref = `${v.s}:${v.a}`;
        if (S.rmode === 'mushaf') {
          span.append(document.createTextNode(stripLeadingBismillah(v.ar, v.s, v.a)));
          const end = el('span', `﴿${toArabicDigits(v.a)}﴾`, 'ayah-end');
          span.append(end);
          span.append(document.createTextNode(' '));
        } else {
          span.append(el('span', String(v.a), 'meal-num'));
          span.append(document.createTextNode(v.tr + ' '));
        }
        span.onclick = () => openAyahSheet(v, span);
        flow.append(span);
      }
      flushFlow();

      // Sayfa alt bilgisi
      const foot = el('div', null, 'mushaf-page-foot');
      const pText = grp.page ? `Sayfa ${grp.page} · ${toArabicDigits(grp.page)}` : NAMES[grp.surah - 1];
      foot.append(el('span', pText, 'mushaf-page-pill'));
      inner.append(foot);

      pageEl.append(inner);
      return pageEl;
    });
    box.replaceChildren(...pages);
  }

  if (atRef) {
    setTimeout(() => {
      const target = box.querySelector(`[data-ref="${atRef}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('selected');
        setTimeout(() => target.classList.remove('selected'), 1600);
      }
    }, 180);
  }
}

function updateReaderHeader() {
  if (readerSource === 'page') {
    const first = lastLoadedPageData?.[0];
    const sLabel = first ? `${NAMES[first.s - 1]} Sûresi` : 'Kur’ân-ı Kerîm';
    $('#stitle').textContent = `Mushaf · Sayfa ${currentPage}`;
    $('#smeta').textContent = `${sLabel}${first?.juz ? ` · ${first.juz}. Cüz` : ''} · 604 sayfa`;
    $('#prevSurah').textContent = '← Önceki Sayfa';
    $('#nextSurah').textContent = 'Sonraki Sayfa →';
    $('#prevSurah').disabled = currentPage <= 1;
    $('#nextSurah').disabled = currentPage >= 604;
  } else {
    $('#stitle').textContent = `${currentSurah}. ${NAMES[currentSurah - 1]} Sûresi`;
    $('#smeta').textContent = `${NAMES_AR[currentSurah - 1]} · ${MEDENI.has(currentSurah) ? 'Medenî' : 'Mekkî'} · ${AYAH_COUNTS[currentSurah - 1]} ayet · Syf. ${SURAH_PAGES[currentSurah - 1]}`;
    $('#prevSurah').textContent = '← Önceki Sûre';
    $('#nextSurah').textContent = 'Sonraki Sûre →';
    $('#prevSurah').disabled = currentSurah <= 1;
    $('#nextSurah').disabled = currentSurah >= 114;
  }
}

async function openSurah(n, atAyah) {
  readerSource = 'surah';
  currentSurah = n;
  lastLoadedSurahData = null;
  $('#surahList').hidden = true;
  $('#reader').hidden = false;
  updateReaderHeader();

  const box = $('#ayahs');
  box.replaceChildren(el('div', 'Sûre yükleniyor…', 'empty-state'));
  window.scrollTo(0, 0);

  try {
    let a = await dbGet('s' + n);
    if (!a) {
      const r = await getJSON(`https://api.alquran.cloud/v1/surah/${n}/editions/quran-uthmani,tr.diyanet`);
      a = zipAyahs(r.data[0].ayahs, r.data[1].ayahs, n);
      dbPut('s' + n, a);
      cachedSurahs.add(n);
    } else {
      // Eski önbellek formatı için s/a alanlarını güvenceye al
      a = a.map((x, idx) => ({ ...x, s: x.s || n, a: x.a || (idx + 1) }));
    }
    lastLoadedSurahData = a;
    renderAyahsIntoView(a, atAyah ? `${n}:${atAyah}` : null);
  } catch {
    const retry = el('button', 'Tekrar Dene', 'btn btn-primary');
    retry.onclick = () => openSurah(n, atAyah);
    const empty = el('div', null, 'empty-state');
    empty.append(el('p', 'Sûre indirilemedi. İnternet bağlantınızı kontrol edin.'), retry);
    box.replaceChildren(empty);
  }
}

async function openPage(pageNum, focusSurah, focusAyah) {
  const p = Math.max(1, Math.min(604, Math.floor(+pageNum) || 1));
  readerSource = 'page';
  currentPage = p;
  lastLoadedPageData = null;
  $('#surahList').hidden = true;
  $('#reader').hidden = false;
  updateReaderHeader();

  const box = $('#ayahs');
  box.replaceChildren(el('div', `Sayfa ${p} yükleniyor…`, 'empty-state'));
  window.scrollTo(0, 0);

  try {
    let a = await dbGet('p' + p);
    if (!a) {
      const r = await getJSON(`https://api.alquran.cloud/v1/page/${p}/editions/quran-uthmani,tr.diyanet`);
      a = zipAyahs(r.data[0].ayahs, r.data[1].ayahs);
      dbPut('p' + p, a);
    }
    lastLoadedPageData = a;
    updateReaderHeader();
    renderAyahsIntoView(a, focusSurah && focusAyah ? `${focusSurah}:${focusAyah}` : null);
  } catch {
    const retry = el('button', 'Tekrar Dene', 'btn btn-primary');
    retry.onclick = () => openPage(p);
    const empty = el('div', null, 'empty-state');
    empty.append(el('p', 'Sayfa yüklenemedi. İnternet bağlantınızı kontrol edin.'), retry);
    box.replaceChildren(empty);
  }
}

$('#pageGo').onclick = () => {
  const v = parseInt($('#pageInput').value || $('#pageInput').placeholder || '1', 10);
  if (isNaN(v) || v < 1 || v > 604) return toast('1 ile 604 arasında bir sayfa girin');
  openPage(v);
};
$('#pageInput').onkeydown = e => { if (e.key === 'Enter') $('#pageGo').click(); };

$('#back').onclick = () => {
  closeAyahSheet();
  $('#reader').hidden = true;
  $('#surahList').hidden = false;
  currentSurah = 0;
  currentPage = 0;
  surahList();
};
$('#prevSurah').onclick = () => {
  if (readerSource === 'page') { if (currentPage > 1) openPage(currentPage - 1); }
  else if (currentSurah > 1) openSurah(currentSurah - 1);
};
$('#nextSurah').onclick = () => {
  if (readerSource === 'page') { if (currentPage < 604) openPage(currentPage + 1); }
  else if (currentSurah < 114) openSurah(currentSurah + 1);
};
$('#q').oninput = surahList;
$('#qClear').onclick = () => { $('#q').value = ''; surahList(); };
$('#fontUp').onclick = () => { S.arSize = Math.min(44, S.arSize + 2); S.trSize = Math.min(22, S.trSize + 1); save('arSize', S.arSize); save('trSize', S.trSize); applyReaderPrefs(); };
$('#fontDown').onclick = () => { S.arSize = Math.max(19, S.arSize - 2); S.trSize = Math.max(12, S.trSize - 1); save('arSize', S.arSize); save('trSize', S.trSize); applyReaderPrefs(); };
$$('.reader-modes button').forEach(b => {
  b.onclick = () => {
    S.rmode = b.dataset.rmode;
    save('rmode', S.rmode);
    const data = readerSource === 'page' ? lastLoadedPageData : lastLoadedSurahData;
    if (data) renderAyahsIntoView(data);
    else applyReaderPrefs();
  };
});

$('#dl').onclick = async () => {
  const b = $('#dl');
  const wrap = $('#dlProgressWrap');
  const bar = $('#dlProgressBar');
  const txt = $('#dlProgressText');
  b.disabled = true;
  b.textContent = 'İndiriliyor…';
  wrap.hidden = false;
  bar.style.width = '5%';
  txt.textContent = 'Hazırlanıyor…';
  try {
    const [ar, tr] = await Promise.all([
      getJSON('https://api.alquran.cloud/v1/quran/quran-uthmani', 45000),
      getJSON('https://api.alquran.cloud/v1/quran/tr.diyanet', 45000)
    ]);
    for (let i = 0; i < 114; i++) {
      await dbPut('s' + (i + 1), zipAyahs(ar.data.surahs[i].ayahs, tr.data.surahs[i].ayahs, i + 1));
      cachedSurahs.add(i + 1);
      if ((i + 1) % 6 === 0 || i === 113) {
        const pct = Math.round(((i + 1) / 114) * 100);
        bar.style.width = pct + '%';
        txt.textContent = `${i + 1} / 114`;
      }
    }
    b.textContent = 'Çevrimdışı Hazır ✓';
    toast('Tüm Kur’an-ı Kerîm çevrimdışı kaydedildi');
    surahList();
    setTimeout(() => { wrap.hidden = true; }, 2200);
  } catch {
    b.textContent = 'Tekrar Dene';
    b.disabled = false;
    wrap.hidden = true;
    toast('İndirme tamamlanamadı, interneti kontrol edin');
  }
};

/* ---- Konum, Reverse Geocoding & Dünya Saatleri ---- */
const searchCity = async q =>
  (await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=tr&name=${encodeURIComponent(q)}`)).results || [];

function setLoc(l) {
  S.loc = { lat: Number(l.lat), lon: Number(l.lon), name: l.name, tz: safeTz(l.tz || S.loc.tz) };
  save('loc', S.loc);
  lastSync = '';
  loadTimes();
  loadWeather();
  updateQibla();
  world();
  toast(`${S.loc.name} seçildi`);
}

function renderPresets(containerId, closeOnSelect = false) {
  const wrap = $('#' + containerId);
  wrap.replaceChildren(...PRESET_CITIES.map(c => {
    const b = el('button', c.name, 'chip-btn');
    b.type = 'button';
    b.onclick = () => {
      setLoc(c);
      if (closeOnSelect) $('#locSheet').hidden = true;
      show('vakit');
    };
    return b;
  }));
}

async function resolveCityName(lat, lon) {
  try {
    const r = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=tr`, 7000);
    return r.city || r.locality || r.principalSubdivision || 'Konumum';
  } catch {
    return 'Konumum';
  }
}

async function locateGps(closeSheet = false) {
  if (!navigator.geolocation) {
    toast('Bu cihazda konum desteklenmiyor');
    return;
  }
  toast('Konum alınıyor…');
  navigator.geolocation.getCurrentPosition(async p => {
    const lat = p.coords.latitude;
    const lon = p.coords.longitude;
    const name = await resolveCityName(lat, lon);
    setLoc({ lat, lon, name, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    if (closeSheet) $('#locSheet').hidden = true;
    show('vakit');
  }, () => {
    toast('Konum izni alınamadı. Şehir arayabilirsiniz.');
  }, { timeout: 12000, enableHighAccuracy: true });
}

$('#place').onclick = () => { $('#locSheet').hidden = false; };
$('#closeSheet').onclick = () => { $('#locSheet').hidden = true; };
$('#locSheet').onclick = e => { if (e.target.id === 'locSheet') $('#locSheet').hidden = true; };
$('#gpsBtn').onclick = () => locateGps(true);

async function runCitySearch(inputId, listId, allowAddWorld, closeSheet) {
  const q = $('#' + inputId).value.trim();
  if (!q) return;
  const ul = $('#' + listId);
  ul.hidden = false;
  ul.replaceChildren(el('li', 'Aranıyor…', 'empty-state'));
  try {
    const r = await searchCity(q);
    if (!r.length) {
      ul.replaceChildren(el('li', 'Sonuç bulunamadı.', 'empty-state'));
      return;
    }
    ul.replaceChildren(...r.map(c => {
      const li = el('li');
      const l = { name: c.name, lat: c.latitude, lon: c.longitude, tz: c.timezone };
      const label = [c.name, c.admin1, c.country].filter(Boolean).join(', ');
      const acts = el('div', null, 'res-actions');
      const use = el('button', 'Seç', 'chip-btn');
      use.type = 'button';
      use.onclick = () => {
        setLoc(l);
        ul.hidden = true;
        if (closeSheet) $('#locSheet').hidden = true;
        show('vakit');
      };
      acts.append(use);
      if (allowAddWorld) {
        const add = el('button', '+ Saat', 'chip-btn');
        add.type = 'button';
        add.onclick = () => {
          const exists = S.world.some(w => w.name === l.name && Math.abs(w.lat - l.lat) < 0.2);
          if (exists) return toast(`${l.name} zaten listede`);
          S.world.push(l);
          save('world', S.world);
          ul.hidden = true;
          world();
          toast(`${l.name} dünya saatlerine eklendi`);
        };
        acts.append(add);
      }
      li.append(el('span', label), acts);
      return li;
    }));
  } catch {
    ul.replaceChildren(el('li', 'Arama yapılamadı. İnterneti kontrol edin.', 'empty-state'));
  }
}

$('#find').onclick = () => runCitySearch('city', 'results', true, false);
$('#city').onkeydown = e => { if (e.key === 'Enter') $('#find').click(); };
$('#sheetFind').onclick = () => runCitySearch('sheetCity', 'sheetResults', false, true);
$('#sheetCity').onkeydown = e => { if (e.key === 'Enter') $('#sheetFind').click(); };

function tzOffsetDiffLabel(targetTz) {
  try {
    const now = new Date();
    const parse = tz => {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: safeTz(tz),
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(now);
      const get = t => Number(parts.find(p => p.type === t)?.value || 0);
      return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') === 24 ? 0 : get('hour'), get('minute'));
    };
    const diffMin = Math.round((parse(targetTz) - parse(S.loc.tz)) / 60000);
    if (diffMin === 0) return 'Aynı saat';
    const sign = diffMin > 0 ? '+' : '−';
    const abs = Math.abs(diffMin);
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return `${sign}${h} sa${m ? ` ${m} dk` : ''}`;
  } catch {
    return '';
  }
}

function world() {
  const ul = $('#world');
  if (!S.world.length) {
    ul.replaceChildren(el('li', 'Henüz şehir eklenmedi. Yukarıdan arayarak ekleyebilirsiniz.', 'empty-state'));
    return;
  }
  ul.replaceChildren(...S.world.map((c, i) => {
    const li = el('li');
    const left = el('div');
    left.append(
      el('div', c.name, 'world-city'),
      el('div', `${fmt(new Date(), { weekday: 'short', day: 'numeric', month: 'short' }, c.tz)} · ${tzOffsetDiffLabel(c.tz)}`, 'muted small')
    );
    const right = el('div', null, 'prayer-right');
    right.append(el('span', hm(new Date(), c.tz), 'world-time'));
    const del = el('button', null, 'icon-btn');
    del.type = 'button';
    del.setAttribute('aria-label', `${c.name} kaldır`);
    del.innerHTML = ICONS.trash;
    del.onclick = ev => {
      ev.stopPropagation();
      S.world.splice(i, 1);
      save('world', S.world);
      world();
    };
    right.append(del);
    li.append(left, right);
    li.onclick = () => { setLoc({ ...c }); show('vakit'); };
    return li;
  }));
}

/* ---- Kıble Pusulası ---- */
let qiblaBearing = 0;
let compassLive = false;
let lastAligned = false;

function buildCompassTicks() {
  const g = $('#dialTicks');
  if (!g || g.childElementCount) return;
  const ns = 'http://www.w3.org/2000/svg';
  for (let deg = 0; deg < 360; deg += 5) {
    const major = deg % 30 === 0;
    const mid = deg % 15 === 0;
    const r1 = 108;
    const r2 = major ? 96 : mid ? 100 : 103;
    const rad = (deg - 90) * Math.PI / 180;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', (130 + r1 * Math.cos(rad)).toFixed(1));
    line.setAttribute('y1', (130 + r1 * Math.sin(rad)).toFixed(1));
    line.setAttribute('x2', (130 + r2 * Math.cos(rad)).toFixed(1));
    line.setAttribute('y2', (130 + r2 * Math.sin(rad)).toFixed(1));
    line.setAttribute('stroke', 'currentColor');
    line.setAttribute('stroke-opacity', major ? '0.75' : '0.28');
    line.setAttribute('stroke-width', major ? '2' : '1');
    g.append(line);
  }
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateQibla() {
  buildCompassTicks();
  const r = Math.PI / 180;
  const a = S.loc.lat * r;
  const b = KAABA_LAT * r;
  const dl = (KAABA_LON - S.loc.lon) * r;
  qiblaBearing = (Math.atan2(Math.sin(dl), Math.cos(a) * Math.tan(b) - Math.sin(a) * Math.cos(dl)) / r + 360) % 360;
  const dist = haversineKm(S.loc.lat, S.loc.lon, KAABA_LAT, KAABA_LON);
  $('#qiblaAngle').textContent = `${Math.round(qiblaBearing)}°`;
  $('#qiblaDist').textContent = `${Math.round(dist).toLocaleString('tr-TR')} km`;
  $('#kaabaMarker').style.transform = `rotate(${qiblaBearing}deg)`;
  if (!compassLive) {
    $('#dialRing').style.transform = 'rotate(0deg)';
    $('#deviceHeading').textContent = 'Sabit';
    $('#qibla').textContent = `Kuzeyden saat yönünde ${Math.round(qiblaBearing)}°. Canlı pusulayı açarak telefonunuzu hizalayın.`;
  }
}

function applyHeading(head) {
  if (head == null || isNaN(head)) return;
  $('#dialRing').style.transform = `rotate(${-head}deg)`;
  $('#deviceHeading').textContent = `${Math.round(head)}°`;
  let diff = ((qiblaBearing - head + 540) % 360) - 180;
  const aligned = Math.abs(diff) <= 5;
  $('#compassGlow').classList.toggle('aligned', aligned);
  if (aligned) {
    $('#qibla').textContent = 'Kıbleye hizalandınız ✓';
    $('#qiblaStatusBadge').textContent = 'Hizalandı ✓';
    $('#qiblaStatusBadge').classList.add('ok');
    if (!lastAligned) haptic(45);
  } else {
    const dir = diff > 0 ? 'sağa' : 'sola';
    $('#qibla').textContent = `Kıbleye ${Math.abs(Math.round(diff))}° ${dir} dönün.`;
    $('#qiblaStatusBadge').textContent = 'Canlı';
    $('#qiblaStatusBadge').classList.remove('ok');
  }
  lastAligned = aligned;
}

window.onNativeCompass = deg => {
  if (compassLive) applyHeading(deg);
};

let webOrientationHandler = null;
function stopCompass() {
  compassLive = false;
  lastAligned = false;
  $('#compassGlow').classList.remove('aligned');
  $('#qiblaStatusBadge').textContent = 'Statik';
  $('#qiblaStatusBadge').classList.remove('ok');
  $('#live').textContent = 'Canlı Pusulayı Aç';
  if (A && A.stopCompass) A.stopCompass();
  if (webOrientationHandler) {
    window.removeEventListener('deviceorientationabsolute', webOrientationHandler);
    window.removeEventListener('deviceorientation', webOrientationHandler);
    webOrientationHandler = null;
  }
  updateQibla();
}

$('#live').onclick = async () => {
  if (compassLive) return stopCompass();
  compassLive = true;
  $('#live').textContent = 'Canlı Pusulayı Durdur';
  $('#qiblaStatusBadge').textContent = 'Canlı';
  if (A && A.startCompass) {
    A.startCompass();
    toast('Telefonu yatay tutup yavaşça çevirin');
    return;
  }
  try {
    if (window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') {
      stopCompass();
      return toast('Pusula izni verilmedi');
    }
    webOrientationHandler = e => {
      const head = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? (360 - e.alpha) % 360 : null);
      if (head != null) applyHeading(head);
    };
    window.addEventListener('deviceorientationabsolute', webOrientationHandler);
    window.addEventListener('deviceorientation', webOrientationHandler);
    toast('Telefonu yatay tutup çevirin');
  } catch {
    stopCompass();
    toast('Pusula bu cihazda kullanılamıyor');
  }
};

/* ---- Kaza Namazı & Zikirmatik ---- */
function updateKazaSummary() {
  const total = KAZA_LIST.reduce((acc, n) => acc + (S.kaza[n] || 0), 0);
  const maxOne = Math.max(0, ...KAZA_LIST.map(n => S.kaza[n] || 0));
  const dk = dayKey(new Date());
  const todayCnt = S.kazaToday.date === dk ? S.kazaToday.count : 0;
  $('#kazaTotal').textContent = total.toLocaleString('tr-TR');
  $('#kazaDays').textContent = maxOne.toLocaleString('tr-TR');
  $('#kazaToday').textContent = todayCnt.toLocaleString('tr-TR');
}

function kaza() {
  updateKazaSummary();
  $('#kazaList').replaceChildren(...KAZA_LIST.map(n => {
    const li = el('li');
    const ctrl = el('div', null, 'kaza-ctrl');
    const minus = el('button', '−', 'kaza-step');
    minus.type = 'button';
    minus.setAttribute('aria-label', `${n} azalt`);
    const inp = el('input');
    inp.type = 'number';
    inp.min = 0;
    inp.value = S.kaza[n] || 0;
    inp.setAttribute('aria-label', `${n} kaza sayısı`);
    const plus = el('button', '+', 'kaza-step');
    plus.type = 'button';
    plus.setAttribute('aria-label', `${n} artır`);
    const doneBtn = el('button', 'Kıldım', 'chip-btn');
    doneBtn.type = 'button';

    const setVal = v => {
      const nv = Math.max(0, Math.floor(+v) || 0);
      S.kaza[n] = nv;
      inp.value = nv;
      save('kaza', S.kaza);
      updateKazaSummary();
    };
    const markPrayed = () => {
      if ((S.kaza[n] || 0) <= 0) return toast(`${n} için kaza borcu yok`);
      setVal((S.kaza[n] || 0) - 1);
      const dk = dayKey(new Date());
      if (S.kazaToday.date !== dk) S.kazaToday = { date: dk, count: 0 };
      S.kazaToday.count++;
      save('kazaToday', S.kazaToday);
      updateKazaSummary();
      haptic(20);
      toast(`${n} kaza namazı kaydedildi`);
    };

    inp.oninput = () => {
      S.kaza[n] = Math.max(0, Math.floor(+inp.value) || 0);
      save('kaza', S.kaza);
      updateKazaSummary();
    };
    minus.onclick = () => { setVal((S.kaza[n] || 0) - 1); haptic(10); };
    plus.onclick = () => { setVal((S.kaza[n] || 0) + 1); haptic(10); };
    doneBtn.onclick = markPrayed;

    ctrl.append(minus, inp, plus, doneBtn);
    li.append(el('span', n, 'kaza-name'), ctrl);
    return li;
  }));
}

$$('.batch-row button').forEach(b => {
  b.onclick = () => {
    const add = +b.dataset.batch;
    KAZA_LIST.forEach(n => { S.kaza[n] = (S.kaza[n] || 0) + add; });
    save('kaza', S.kaza);
    kaza();
    haptic(20);
    toast(`Tüm vakitlere +${add} eklendi`);
  };
});

$$('#kaza .segmented button').forEach(b => {
  b.onclick = () => {
    $$('#kaza .segmented button').forEach(x => x.classList.toggle('on', x === b));
    const isKaza = b.dataset.kmode === 'kaza';
    $('#kazaPane').hidden = !isKaza;
    $('#tesbihPane').hidden = isKaza;
  };
});

/* Zikirmatik */
const ZIKIRS = [
  { label: 'Sübhânallâh', meaning: 'Allah her türlü noksanlıktan münezzehtir', target: 33 },
  { label: 'Elhamdülillâh', meaning: 'Hamd yalnızca Allah’a mahsustur', target: 33 },
  { label: 'Allâhu Ekber', meaning: 'Allah en büyüktür', target: 33 },
  { label: 'Lâ ilâhe illallâh', meaning: 'Allah’tan başka ilâh yoktur', target: 99 },
  { label: 'Salavat', meaning: 'Allâhümme salli alâ Muhammed', target: 100 },
  { label: 'Serbest', meaning: 'Hedefsiz zikir sayacı', target: 0 }
];

function renderTesbih() {
  const z = ZIKIRS[S.tesbih.preset] || ZIKIRS[0];
  $('#zikirChips').replaceChildren(...ZIKIRS.map((it, i) => {
    const b = el('button', it.label, 'chip-btn' + (i === S.tesbih.preset ? ' on' : ''));
    b.type = 'button';
    b.onclick = () => {
      S.tesbih.preset = i;
      S.tesbih.count = 0;
      S.tesbih.lap = 0;
      save('tesbih', S.tesbih);
      renderTesbih();
    };
    return b;
  }));
  $('#zikirLabel').textContent = z.label;
  $('#zikirMeaning').textContent = z.meaning;
  $('#tesbihCount').textContent = S.tesbih.count;
  $('#tesbihTarget').textContent = z.target ? `/ ${z.target}` : 'Serbest';
  $('#tesbihLap').textContent = S.tesbih.lap;
  $('#tesbihTotal').textContent = (S.tesbih.total || 0).toLocaleString('tr-TR');
  const ratio = z.target ? Math.min(1, S.tesbih.count / z.target) : ((S.tesbih.count % 33) / 33);
  $('#tFill').style.strokeDashoffset = (TESBIH_C * (1 - ratio)).toFixed(2);
}

$('#tesbihBtn').onclick = () => {
  const z = ZIKIRS[S.tesbih.preset] || ZIKIRS[0];
  S.tesbih.count++;
  S.tesbih.total = (S.tesbih.total || 0) + 1;
  if (z.target && S.tesbih.count >= z.target) {
    S.tesbih.lap++;
    S.tesbih.count = 0;
    haptic(60);
    toast(`${z.label} turu tamamlandı (${S.tesbih.lap}. tur)`);
  } else {
    haptic(16);
  }
  save('tesbih', S.tesbih);
  renderTesbih();
};
$('#tesbihMinus').onclick = () => {
  if (S.tesbih.count > 0) {
    S.tesbih.count--;
    S.tesbih.total = Math.max(0, (S.tesbih.total || 0) - 1);
    save('tesbih', S.tesbih);
    renderTesbih();
  }
};
$('#tesbihReset').onclick = () => {
  S.tesbih.count = 0;
  S.tesbih.lap = 0;
  save('tesbih', S.tesbih);
  renderTesbih();
  toast('Sayaç sıfırlandı');
};

/* ---- Ayarlar, Ses & İzinler ---- */
let ac, player;
async function playTone() {
  stopTone();
  if (A && A.playPreviewTone && S.tone !== 'dosya') {
    A.playPreviewTone(S.tone);
    return;
  }
  if (S.tone === 'dosya') {
    const f = await dbGet('sound');
    if (f) {
      player = new Audio(URL.createObjectURL(f));
      player.play().catch(() => toast('Ses için ekrana dokunun'));
      return;
    }
    toast('Önce ses dosyası seçin');
    return;
  }
  try {
    ac ??= new AudioContext();
    await ac.resume();
    const notes = S.tone === 'yumusak' ? [392, 494, 587] : S.tone === 'alarm' ? [980, 740, 980, 740] : [880, 660, 880, 660];
    notes.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const t = ac.currentTime + i * 0.45;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.9);
    });
  } catch {}
}

function stopTone() {
  if (A && A.stopPreviewTone) A.stopPreviewTone();
  if (player) { player.pause(); player = null; }
}

function renderAlerts() {
  $('#alerts').replaceChildren(...PRAYERS.map(([k, n]) => {
    const row = el('label', null, 'switch-row');
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.className = 'toggle';
    c.checked = !!S.alerts[k];
    c.onchange = () => {
      S.alerts[k] = c.checked;
      save('alerts', S.alerts);
      syncNative();
      render();
      haptic(12);
    };
    row.append(el('span', n), c);
    return row;
  }));
}

function renderOffsets() {
  $('#offsetsGrid').replaceChildren(...PRAYERS.map(([k, n]) => {
    const box = el('div', null, 'offset-box');
    const ctrl = el('div', null, 'offset-ctrl');
    const dec = el('button', '−');
    dec.type = 'button';
    const val = el('span', `${S.offsets[k] > 0 ? '+' : ''}${S.offsets[k] || 0}`);
    const inc = el('button', '+');
    inc.type = 'button';
    const upd = delta => {
      S.offsets[k] = Math.max(-30, Math.min(30, (S.offsets[k] || 0) + delta));
      val.textContent = `${S.offsets[k] > 0 ? '+' : ''}${S.offsets[k]}`;
      save('offsets', S.offsets);
      lastSync = '';
      render();
    };
    dec.onclick = () => upd(-1);
    inc.onclick = () => upd(1);
    ctrl.append(dec, val, inc);
    box.append(el('span', n), ctrl);
    return box;
  }));
}

function renderReminders() {
  const ul = $('#rlist');
  if (!S.rem.length) {
    ul.replaceChildren(el('li', 'Henüz özel hatırlatıcı eklenmedi.', 'empty-state'));
    return;
  }
  ul.replaceChildren(...S.rem.map((r, i) => {
    const li = el('li');
    const left = el('div');
    left.append(el('strong', r.time), el('span', ` · ${r.text}`));
    const acts = el('div', null, 'res-actions');
    const tgl = document.createElement('input');
    tgl.type = 'checkbox';
    tgl.className = 'toggle';
    tgl.checked = r.enabled !== false;
    tgl.onchange = () => { r.enabled = tgl.checked; save('rem', S.rem); lastSync = ''; syncNative(); };
    const del = el('button', null, 'icon-btn');
    del.type = 'button';
    del.setAttribute('aria-label', 'Sil');
    del.innerHTML = ICONS.trash;
    del.onclick = () => {
      S.rem.splice(i, 1);
      save('rem', S.rem);
      lastSync = '';
      renderReminders();
      syncNative();
    };
    acts.append(tgl, del);
    li.append(left, acts);
    return li;
  }));
}

$('#radd').onclick = () => {
  const text = $('#rtext').value.trim();
  const time = $('#rtime').value;
  if (!text || !time) return toast('Lütfen metin ve saat girin');
  S.rem.push({ text, time, enabled: true });
  save('rem', S.rem);
  $('#rtext').value = '';
  lastSync = '';
  renderReminders();
  syncNative();
  toast('Hatırlatıcı eklendi');
};

function renderNativeStatus(st) {
  if (!A) return;
  let info = st;
  if (!info) {
    try { info = JSON.parse(A.getAppStatus()); } catch { info = {}; }
  }
  $('#nativeStatusCard').hidden = false;
  $('#webPermWrap').hidden = true;
  $('#optFile').hidden = true;
  $('#fileRow').hidden = true;
  if (S.tone === 'dosya') { S.tone = 'cift'; save('tone', 'cift'); }
  $('#alarmNote').textContent = 'Alarmlar uygulama kapalıyken de çalışır. Vakitlerin güncel kalması için uygulamayı ayda en az bir kez açın.';

  const tiles = [
    { lbl: 'Bildirimler', ok: !!info.notif },
    { lbl: 'Tam Alarm', ok: !!info.exact },
    { lbl: 'Konum', ok: !!info.loc }
  ];
  $('#statusGrid').replaceChildren(...tiles.map(t => {
    const d = el('div', null, 'status-tile ' + (t.ok ? 'ok' : 'warn'));
    d.append(el('span', t.lbl, 'muted'), el('strong', t.ok ? 'Açık ✓' : 'Gerekli'));
    return d;
  }));
  $('#exactFix').hidden = !!info.exact;
}
window.onNativeStatus = renderNativeStatus;

$('#permFix').onclick = () => A?.soundSettings();
$('#exactFix').onclick = () => A?.exactAlarmSettings();
$('#try').onclick = playTone;
$('#stop').onclick = stopTone;
$('#testNotif').onclick = () => {
  if (A && A.testNotification) {
    A.testNotification('Ezan Vakti Pro', `${S.loc.name} · Bildirimler sorunsuz çalışıyor.`);
    toast('Test bildirimi gönderildi');
  } else if (window.Notification?.permission === 'granted') {
    new Notification('Ezan Vakti Pro', { body: 'Bildirimler çalışıyor.' });
  } else {
    toast('Önce bildirim izni verin');
  }
};
$('#perm').onclick = async () => {
  try { ac ??= new AudioContext(); await ac.resume(); } catch {}
  const p = window.Notification ? await Notification.requestPermission() : 'yok';
  $('#permState').textContent = p === 'granted' ? 'Bildirim ve ses açık.' : 'Ses açık; bildirim izni verilmedi.';
};

$$('#themePicker button').forEach(b => {
  b.onclick = () => applyTheme(b.dataset.theme);
});

for (const k of ['pre', 'tone', 'method']) {
  $('#' + k).value = S[k];
  $('#' + k).onchange = e => {
    S[k] = e.target.value;
    save(k, S[k]);
    lastSync = '';
    if (k === 'method') loadTimes();
    else syncNative();
  };
}
$('#file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  await dbPut('sound', f);
  S.tone = $('#tone').value = 'dosya';
  save('tone', 'dosya');
  toast('Ses dosyası kaydedildi');
};
$('#refreshTimes').onclick = () => {
  toast('Vakitler yenileniyor…');
  loadTimes();
  loadWeather();
};

/* ---- Navigasyon & Geri Tuşu ---- */
function show(t) {
  currentTab = t;
  $$('main > section').forEach(s => { s.hidden = s.id !== t; });
  $$('.bottom-nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  if (t !== 'dunya' && compassLive) stopCompass();
  window.scrollTo(0, 0);
}
$$('.bottom-nav button').forEach(b => {
  b.onclick = () => { show(b.dataset.t); haptic(8); };
});

window.handleBack = () => {
  if (!$('#ayahSheet').hidden) {
    closeAyahSheet();
    return true;
  }
  if (!$('#locSheet').hidden) {
    $('#locSheet').hidden = true;
    return true;
  }
  if (currentTab === 'kuran' && !$('#reader').hidden) {
    $('#back').click();
    return true;
  }
  if (currentTab !== 'vakit') {
    show('vakit');
    return true;
  }
  return false;
};

/* ---- Canlı Saat & Geri Sayım ---- */
let prevTick = Date.now();
function tick() {
  const now = Date.now();
  if (!A) {
    const crossed = t => t > prevTick && t <= now && now - t < 120000;
    for (const d of days) {
      for (const [k, n] of PRAYERS) {
        if (!S.alerts[k]) continue;
        const at = adjustedTime(d.t[k], k);
        if (crossed(at)) {
          toast(`${n} vakti girdi (${S.loc.name})`);
          playTone();
        }
        const preMin = +S.pre || 0;
        if (preMin && crossed(at - preMin * 60000)) {
          toast(`${n} vaktine ${preMin} dakika kaldı`);
          playTone();
        }
      }
    }
  }
  prevTick = now;

  $('#clock').textContent = fmt(now, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const { prev, next } = prayerTimeline();
  if (next) {
    const s = Math.max(0, Math.ceil((next.at - now) / 1000));
    $('#nextName').textContent = `${next.n} vaktine kalan`;
    $('#count').textContent = [s / 3600, (s / 60) % 60, s % 60]
      .map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
    $('#nextTimeHint').textContent = `Vakit saati ${hm(next.at)}`;
    if (prev && next.at > prev.at) {
      const ratio = Math.max(0, Math.min(1, (now - prev.at) / (next.at - prev.at)));
      $('#ringFill').style.strokeDashoffset = (RING_C * (1 - ratio)).toFixed(2);
    } else {
      $('#ringFill').style.strokeDashoffset = (RING_C * 0.25).toFixed(2);
    }
  }

  const m = Math.floor(now / 60000);
  if (tick.m !== m) {
    tick.m = m;
    render();
    world();
    verses();
  }
  const dk = dayKey(new Date());
  if (tick.d && tick.d !== dk) {
    loadTimes();
    loadWeather();
  }
  tick.d = dk;
}

/* ---- Başlat ---- */
applyTheme(S.theme);
renderPresets('quickCities', false);
renderPresets('sheetPresets', true);
renderAlerts();
renderOffsets();
renderReminders();
renderTesbih();
kaza();
world();
updateQibla();
refreshCachedSurahs();
renderNativeStatus();
loadTimes();
loadWeather();
verses();
tick();
setInterval(tick, 1000);
