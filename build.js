/* PakWeb Studio — static site generator.
   No dependencies. Cloudflare Pages runs this automatically:
   Build command: node build.js     Output directory: dist
   Reads data/settings.json and the markdown files in content/ (edited through /admin) and writes dist/.
   Homepage videos: promo, How a Website Works, How to Order (added 2026-12-10). */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;
const OUT = path.join(ROOT, 'dist');

/* ---------- helpers ---------- */
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function rmrf(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); }
function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, f.name), b = path.join(to, f.name);
    f.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}
function parseFront(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: src };
  const data = {};
  m[1].split(/\r?\n/).forEach((line) => {
    const k = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!k) return;
    let v = k[2].trim();
    if (/^".*"$/.test(v)) v = v.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, '\n');
    else if (/^'.*'$/.test(v)) v = v.slice(1, -1).replace(/''/g, "'");
    else if (v === 'true') v = true;
    else if (v === 'false') v = false;
    data[k[1]] = v;
  });
  return { data, body: m[2] };
}
function inline(s) {
  return s
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => '<a href="' + u + '"' + (/^https?:/.test(u) ? ' rel="noopener"' : '') + '>' + t + '</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
function md(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = []; let i = 0;
  const isBlock = (l) => /^(#{1,4}\s|[-*]\s|\d+\.\s|>\s?|\|)/.test(l) || /^---+$/.test(l.trim());
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { const n = Math.max(2, m[1].length); out.push('<h' + n + '>' + inline(m[2]) + '</h' + n + '>'); i++; continue; }
    if (/^---+$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    if (/^\|/.test(l) && /^\|?\s*:?-{2,}/.test(lines[i + 1] || '')) {
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(l); i += 2; const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
      out.push('<div class="tbl"><table><thead><tr>' + head.map((c) => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
      continue;
    }
    if (/^[-*]\s/.test(l)) { const it = []; while (i < lines.length && /^[-*]\s/.test(lines[i])) { it.push('<li>' + inline(lines[i].replace(/^[-*]\s+/, '')) + '</li>'); i++; } out.push('<ul>' + it.join('') + '</ul>'); continue; }
    if (/^\d+\.\s/.test(l)) { const it = []; while (i < lines.length && /^\d+\.\s/.test(lines[i])) { it.push('<li>' + inline(lines[i].replace(/^\d+\.\s+/, '')) + '</li>'); i++; } out.push('<ol>' + it.join('') + '</ol>'); continue; }
    if (/^>\s?/.test(l)) { const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; } out.push('<blockquote>' + inline(q.join(' ')) + '</blockquote>'); continue; }
    if (/^</.test(l.trim())) { const h = []; while (i < lines.length && lines[i].trim()) { h.push(lines[i]); i++; } out.push(h.join('\n')); continue; }
    const p = []; while (i < lines.length && lines[i].trim() && !isBlock(lines[i])) { p.push(lines[i]); i++; }
    out.push('<p>' + inline(p.join(' ')) + '</p>');
  }
  return out.join('\n');
}
function loadCollection(dir) {
  const d = path.join(ROOT, 'content', dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith('.md')).map((f) => {
    const { data, body } = parseFront(fs.readFileSync(path.join(d, f), 'utf8'));
    const slug = (data.slug && String(data.slug)) || f.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
    const dt = data.date ? new Date(data.date) : new Date();
    return Object.assign({}, data, { slug, body, date: isNaN(dt) ? new Date() : dt });
  }).sort((a, b) => b.date - a.date);
}
const fmtDate = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const iso = (d) => d.toISOString().slice(0, 10);
const readMins = (html) => Math.max(2, Math.round(html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200));

/* ---------- settings ---------- */
const S = JSON.parse(read('data/settings.json'));
const SITE = String(S.site_url || '').replace(/\/+$/, '');
let digits = String(S.whatsapp || '').replace(/\D/g, '');
if (digits.startsWith('00')) digits = digits.slice(2); else if (digits.startsWith('0')) digits = '92' + digits.slice(1);
const WA = (msg) => 'https://wa.me/' + digits + '?text=' + encodeURIComponent(msg);
const WA_BASE = WA('Assalam-o-Alaikum! I want a website from PakWeb Studio.');
const tokens = Object.assign({}, S, { wa_link: WA_BASE, wa_digits: digits, year: String(new Date().getUTCFullYear()) });
const fill = (html) => html.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in tokens ? esc2(tokens[k]) : m));
function esc2(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

/* ---------- design pieces ---------- */
const LOGO = '<svg class="logo-mark" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg" x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse"><stop stop-color="#1ec26a"/><stop offset="1" stop-color="#0b7a3b"/></linearGradient></defs><path d="M24 2.5 43 13.5v21L24 45.5 5 34.5v-21z" fill="url(#lg)"/><circle cx="24" cy="24" r="9" fill="none" stroke="#fff" stroke-width="2"/><ellipse cx="24" cy="24" rx="4" ry="9" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M15 24h18" stroke="#fff" stroke-width="1.6"/><path d="m11.5 19-4 5 4 5M36.5 19l4 5-4 5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const IC = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
const ICONS = {
  biz: IC('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>'),
  store: IC('<path d="M4 9 5.5 4h13L20 9M4 9v11h16V9M4 9h16"/><path d="M9 20v-6h6v6"/>'),
  blog: IC('<path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>'),
  tools: IC('<path d="m14.5 6.5 3-3 3 3-3 3M3 21l9.5-9.5M13 7l4 4"/><path d="M8 3 6 5l2 2-3 3-2-2"/>'),
  school: IC('<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>'),
  person: IC('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
  check: IC('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  pin: IC('<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z"/><circle cx="12" cy="10" r="2.8"/>'),
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.2-1.4A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3.1.8.8-3-.2-.3a8.2 8.2 0 1 1 7 3.9Zm4.5-6.1c-.2-.1-1.500-.7-1.700-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.2-.4.2-.4.700-1.300a.5.500 0 0 0 0-.5c-.1-.1-.6-1.400-.8-1.900s-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.200 5.200 5.200 0 0 0 1.100 2.800 11.900 11.900 0 0 0 4.600 4.100c1.700.7 2.400.8 3.200.7a2.700 2.700 0 0 0 1.800-1.300 2.200 2.200 0 0 0 .2-1.300c-.1-.1-.2-.1-.5-.3Z"/></svg>',
  chan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z"/><path d="M15 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>',
};

const NAV = [['/', 'Home'], ['/services/', 'Services'], ['/pricing/', 'Pricing'], ['/samples/', 'Samples'], ['/order/', 'How to Order'], ['/blog/', 'Blog'], ['/faq/', 'FAQ'], ['/contact/', 'Contact']];

/* ---------- offers (Offers collection) ---------- */
const today = new Date(); today.setUTCHours(0, 0, 0, 0);
const offers = loadCollection('offers').filter((o) => {
  if (o.active !== true) return false;
  if (o.end) { const e = new Date(o.end); if (!isNaN(e) && e < today) return false; }
  return true;
});
function offerHtml(o, big) {
  const msg = 'Assalam-o-Alaikum! I want this offer from PakWeb Studio: ' + o.title;
  return '<div class="offer' + (big ? ' offer-big' : '') + '" data-start="' + esc(o.start || '') + '" data-end="' + esc(o.end || '') + '"><div><span class="offer-tag">' + esc(o.name || 'Offer') + '</span> <strong>' + esc(o.title) + '</strong>' + (o.details ? '<span class="offer-d"> — ' + esc(o.details) + '</span>' : '') + (o.end ? '<small> Valid till ' + esc(fmtDate(new Date(o.end))) + '.</small>' : '') + '</div><div class="offer-countdown" data-countdown-end="' + esc(o.countdown_end || '') + '" aria-label="Offer countdown"><span class="cd-label">Ends in</span><span class="cd-box"><b data-cd="d">--</b><small>Days</small></span><span class="cd-box"><b data-cd="h">--</b><small>Hrs</small></span><span class="cd-box"><b data-cd="m">--</b><small>Min</small></span><span class="cd-box"><b data-cd="s">--</b><small>Sec</small></span></div><a class="btn offer-btn" href="' + WA(msg) + '" rel="noopener">Order Now</a></div>';
}

/* ---------- layout ---------- */
const pages = [];
function layout(o) {
  const url = SITE + o.path;
  const title = o.title;
  const img = SITE + '/og.png';
  const ld = (o.ld || []).map((x) => '<script type="application/ld+json">' + JSON.stringify(x) + '</script>').join('');
  const nav = NAV.map(([h, t]) => '<a href="' + h + '"' + (o.path === h || (h !== '/' && o.path.startsWith(h)) ? ' aria-current="page"' : '') + '>' + t + '</a>').join('');
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="google-site-verification" content="aN85jF856H3LJnb4HxjMnkh8Og-Mqv5ECd1m7Z1QiVU"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + esc(title) + '</title><meta name="description" content="' + esc(o.desc) + '">'
    + '<link rel="canonical" href="' + url + '"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#12a150">'
    + '<meta property="og:type" content="' + (o.og || 'website') + '"><meta property="og:site_name" content="{{site_name}}"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(o.desc) + '"><meta property="og:url" content="' + url + '"><meta property="og:image" content="' + img + '">'
    + '<meta name="twitter:card" content="summary_large_image">' + (o.noindex ? '<meta name="robots" content="noindex">' : '')
    + '<link rel="stylesheet" href="/style.css?v=20261231">' + ld + '</head><body>'
    + '<a class="skip" href="#main">Skip to content</a>' + (o.top || '')
    + '<div class="strip"><a href="{{channel}}" rel="noopener">' + ICONS.chan + '<span>Join our WhatsApp Channel for website tips and offers</span><b>Join →</b></a></div>'
    + '<header class="hdr"><div class="wrap hdr-in"><a class="brand" href="/" aria-label="{{site_name}} home">' + LOGO + '<span>PakWeb <b>Studio</b></span></a>'
    + '<button class="burger" id="burger" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span></button>'
    + '<nav class="nav" id="nav" aria-label="Main">' + nav + '<a class="nav-chan" href="{{channel}}" rel="noopener">' + ICONS.chan + 'Join our WhatsApp Channel</a></nav>'
    + '<a class="btn btn-sm hdr-cta" href="{{wa_link}}" rel="noopener">' + ICONS.wa + 'Order on WhatsApp</a></div></header>'
    + '<main id="main">' + o.body + '</main>'
    + '<footer class="ftr"><div class="wrap"><div class="ftr-grid"><div><a class="brand" href="/">' + LOGO + '<span>PakWeb <b>Studio</b></span></a><p class="ftr-about">{{about_text}}</p></div>'
    + '<div><h4>Pages</h4><a href="/services/">Services</a><a href="/pricing/">Pricing</a><a href="/samples/">Samples</a><a href="/order/">How to Order</a><a href="/faq/">FAQ</a></div>'
    + '<div><h4>Learn</h4><a href="/blog/">Blog</a><a href="/guides/">Guides</a><a href="/facts/">Facts</a><a href="/privacy/">Privacy Policy</a><a href="/terms/">Terms</a></div>'
    + '<div><h4>Contact</h4><a href="{{wa_link}}" rel="noopener">WhatsApp: {{whatsapp}}</a><a href="mailto:{{email}}">{{email}}</a><a class="chan-link" href="{{channel}}" rel="noopener">' + ICONS.chan + 'Join our WhatsApp Channel</a><a href="{{facebook}}" target="_blank" rel="noopener">Facebook Page</a><a href="{{youtube}}" target="_blank" rel="noopener">YouTube</a></div></div>'
    + '<div class="ftr-bot"><span>© {{year}} {{site_name}}. All rights reserved.</span><span>Made in Pakistan 🇵🇰</span></div></div></footer>'
    + '<a class="wa-float" href="{{wa_link}}" rel="noopener" aria-label="Chat on WhatsApp">' + ICONS.wa + '</a>'
    + '<script src="/app.js?v=20261231" defer></script></body></html>';
  const full = fill(html);
  const file = o.path === '/' ? 'index.html' : o.path.replace(/^\/|\/$/g, '') + '/index.html';
  const dest = path.join(OUT, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, full);
  if (!o.noindex) pages.push({ path: o.path, date: o.date || iso(new Date()), pri: o.pri || '0.7' });
}
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: SITE + it[1] })) });
const cta = (msg, label) => '<a class="btn" href="' + WA(msg) + '" rel="noopener">' + ICONS.wa + (label || 'Order on WhatsApp') + '</a>';
const chanBtn = '<a class="btn btn-o" href="{{channel}}" rel="noopener">' + ICONS.chan + 'Join our WhatsApp Channel</a>';
const head = (t, s, extra) => '<section class="page-head"><div class="wrap"><h1>' + t + '</h1>' + (s ? '<p class="lead">' + s + '</p>' : '') + (extra || '') + '</div></section>';

const PACKS = [
  { id: 'business', icon: 'biz', name: 'Simple Business / Portfolio Website', price: '{{price_business}}', desc: 'A clean website for a shop, company, freelancer or personal portfolio.', items: ['Up to 5 pages (Home, About, Services, Gallery, Contact)', 'WhatsApp and call buttons', 'Google map and contact section', 'Mobile-friendly and fast'] },
  { id: 'blog', icon: 'blog', name: 'Blog / News Website (like Pak Infos)', price: '{{price_blog}}', desc: 'A website where you publish articles, news or updates.', items: ['Blog home, article pages and categories', 'Easy posting from your phone', 'Search-friendly page structure', 'Share buttons and related posts'] },
  { id: 'tools', icon: 'tools', name: 'Tools Website (like ZipTools)', price: '{{price_tools}}', desc: 'A website full of useful online tools, such as converters and calculators.', items: ['Choice of working tools made for your idea', 'One page per tool for Google ranking', 'Runs on any phone, no app needed', 'Ready for Google AdSense later'] },
  { id: 'store', icon: 'store', name: 'Online Store (E-commerce)', price: '{{price_store}}', desc: 'A store where customers browse products and order, with the order coming to your WhatsApp.', items: ['Product pages with photos and prices', 'Cart and order-on-WhatsApp checkout', 'Categories and search', 'Easy product updates'] },
];
const packCard = (p, withBtn) => '<article class="pack" id="' + p.id + '"><div class="pack-ic">' + ICONS[p.icon] + '</div><h3>' + p.name + '</h3><p class="pack-d">' + p.desc + '</p><div class="price"><small>from</small> Rs <b>' + p.price + '</b></div><div class="incl">Domain included (first year)</div><ul class="ticks">' + p.items.map((i) => '<li>' + ICONS.check + i + '</li>').join('') + '</ul>' + (withBtn ? cta('Assalam-o-Alaikum! I want to order the "' + p.name + '" package from PakWeb Studio.', 'Order this package') : '') + '</article>';

const CAT_PRICES=[["Business Website",15000],["Company Website",20000],["Corporate Website",20000],["Small Business Website",15000],["Startup Website",15000],["Agency Website",20000],["Consultancy Website",20000],["Franchise Website",20000],["B2B Website",15000],["Portfolio Website",10000],["Personal Website",10000],["Resume/CV Website",10000],["Freelancer Website",10000],["Landing Page",10000],["One-Page Website",10000],["Online Store",35000],["E-commerce Website",35000],["Shopify-style Store",35000],["WooCommerce Store",35000],["Clothing Store",35000],["Shoes Store",35000],["Electronics Store",35000],["Mobile Shop Website",15000],["Grocery Store Website",35000],["Kiryana Store Website",35000],["Cosmetics Store",35000],["Jewelry Store",35000],["Furniture Store",35000],["Book Store",35000],["Toy Store",35000],["Sports Store",35000],["Auto Parts Store",35000],["Pharmacy Store",35000],["Wholesale Website",35000],["Dropshipping Store",35000],["Digital Products Store",35000],["Marketplace Website",35000],["Classified Ads Website",27000],["Restaurant Website",15000],["Cafe Website",15000],["Bakery Website",15000],["Fast Food Website",15000],["Pizza Shop Website",15000],["Burger Shop Website",15000],["Sweet Shop Website",15000],["Hotel Website",20000],["Guest House Website",15000],["Resort Website",20000],["Travel Agency Website",20000],["Tour Website",15000],["Booking Website",27000],["Clinic Website",20000],["Hospital Website",20000],["Doctor Website",15000],["Dentist Website",15000],["Pharmacy Website",15000],["Laboratory Website",15000],["Gym Website",15000],["Fitness Website",15000],["Salon Website",15000],["Spa Website",15000],["Beauty Parlour Website",15000],["Barber Shop Website",15000],["School Website",20000],["College Website",20000],["University Website",20000],["Academy Website",20000],["Coaching Center Website",15000],["Tuition Website",15000],["Online Course Website",50000],["LMS Website",50000],["Madrasa Website",15000],["Library Website",15000],["Driving School Website",20000],["Plumber Website",15000],["Electrician Website",15000],["Carpenter Website",15000],["Painter Website",15000],["AC Repair Website",15000],["Car Workshop Website",15000],["Mechanic Website",15000],["Car Wash Website",15000],["Cleaning Service Website",15000],["Home Services Website",15000],["Construction Company Website",20000],["Builder Website",15000],["Architect Website",20000],["Interior Designer Website",15000],["Real Estate Website",20000],["Property Dealer Website",15000],["Rent-a-Car Website",27000],["Transport Website",20000],["Courier Website",20000],["Logistics Website",20000],["Security Company Website",20000],["Event Planner Website",15000],["Wedding Website",15000],["Photography Website",15000],["Videography Website",18000],["Printing Press Website",15000],["Tailor Website",15000],["Boutique Website",15000],["Laundry Website",15000],["Pet Shop Website",35000],["Veterinary Website",15000],["Blog Website",18000],["News Website",18000],["Magazine Website",18000],["Article Website",18000],["Video Website",18000],["YouTube-style Website",18000],["Podcast Website",18000],["Music Website",18000],["Recipe Website",18000],["Tools Website",30000],["Calculator Website",30000],["Converter Website",30000],["Job Portal Website",27000],["Matrimonial Website",27000],["Directory Website",27000],["Forum Website",18000],["Community Website",18000],["NGO/Charity Website",18000],["Mosque Website",18000],["Church Website",18000],["Temple Website",18000],["Lawyer Website",20000],["Law Firm Website",20000],["Accountant Website",15000],["Tax Consultant Website",15000],["Insurance Website",20000],["Finance Website",20000],["Loan Website",15000],["Software Company Website",20000],["IT Company Website",20000],["Web Design Agency Website",20000],["Digital Marketing Agency Website",20000],["SEO Agency Website",20000],["Social Media Agency Website",20000],["Agriculture/Farm Website",15000],["Dairy Farm Website",15000],["Poultry Farm Website",15000],["Solar Company Website",20000],["Electronics Repair Website",15000],["Mobile Repair Website",15000],["Computer Shop Website",35000],["CCTV Company Website",20000],["Generator Company Website",20000],["Water Plant Website",15000],["Marriage Hall Website",20000],["Banquet Hall Website",20000],["Cinema Website",15000],["Game Website",18000],["Sports Club Website",18000],["Cricket Academy Website",18000],["City/District News Website",18000],["Weather Website",18000],["Currency Rate Website",18000],["Gold Rate Website",18000],["Petrol Price Website",18000],["Result Website",18000],["Admission Website",15000],["Scholarship Website",18000],["Visa Consultancy Website",20000],["Immigration Website",20000],["Study Abroad Website",20000],["Google Business Profile Setup",6000],["Website Redesign",15000],["Website Speed/SEO Fix",10000],["Landing Page for Ads",10000],["WhatsApp Order Website",15000],["Social Media Website",50000],["Social Networking Website",50000],["Entertainment Website",18000],["Video Streaming Website",50000],["OTT Website",50000],["Short Video/Reels Website",18000],["Blogging Website",18000],["News & Article Website",18000],["Meme Website",18000],["Jokes Website",18000],["Poetry/Shayari Website",18000],["Quotes Website",18000],["Status Video Website",18000],["Wallpaper Website",18000],["Photo Gallery Website",18000],["Gaming Website",18000],["Online Games Website",18000],["Quiz Website",18000],["Astrology/Horoscope Website",18000],["Dream Interpretation Website",15000],["Baby Names Website",15000],["Islamic Website",18000],["Quran/Hadith Website",18000],["Dua Website",15000],["Naat Website",15000],["Music/Song Website",18000],["Movie Website",18000],["Drama Website",18000],["Sports News Website",18000],["Cricket Website",18000],["Live Score Website",18000],["Tech News Website",18000],["Mobile Reviews Website",18000],["Gadget Website",18000],["AI Tools Website",30000],["Online Tools Website",30000],["Image Tools Website",30000],["Video Downloader Tools Website",30000],["PDF Tools Website",30000],["SEO Tools Website",30000],["Social Media Tools Website",30000],["Hashtag Generator Website",30000],["Caption Generator Website",30000],["DP/Profile Picture Website",15000],["DP Maker Website",30000],["Photo Editor Website",30000],["Resume Maker Website",30000],["Invoice Generator Website",30000],["QR Code Generator Website",30000],["Password Generator Website",30000],["Age Calculator Website",30000],["EMI Calculator Website",30000],["BMI Calculator Website",30000],["Unit Converter Website",30000],["Currency Converter Website",30000],["Text Tools Website",30000],["Word Counter Website",30000],["Plagiarism Checker Website",30000],["Grammar Checker Website",30000],["Essay/Assignment Website",15000],["Notes Website",18000],["Past Papers Website",18000],["MCQs Website",18000],["GK Website",18000],["Current Affairs Website",18000],["Jobs Website",27000],["Sarkari Jobs Website",27000],["Date Sheet Website",15000],["Roll Number Slip Website",15000],["Fee Calculator Website",30000],["Salary Calculator Website",30000],["Tax Calculator Website",30000],["Zakat Calculator Website",30000],["Prayer Times Website",18000],["Ramadan Website",18000],["Eid Website",18000],["Earthquake News Website",18000],["Lottery/Prize Bond Website",18000],["Silver Rate Website",18000],["Dollar Rate Website",18000],["Petrol/Diesel Price Website",18000],["Cement/Steel Rate Website",18000],["Mandi Rate Website",18000],["Property Rate Website",18000],["Car Price Website",18000],["Mobile Price Website",18000],["Laptop Price Website",18000],["Bike Price Website",18000],["Recipe/Cooking Website",18000],["Health Tips Website",18000],["Beauty Tips Website",18000],["Fashion Website",18000],["Mehndi Design Website",15000],["Dress Design Website",15000],["Home Design Website",15000],["Interior Design Website",15000],["Travel Guide Website",18000],["Hotel Booking Website",27000],["Flight Booking Website",27000],["Bus Booking Website",27000],["Train Timing Website",15000],["Courier Tracking Website",27000],["SIM Owner Details Website",15000],["CNIC Information Website",15000],["Vehicle Verification Website",27000],["Online Shopping Website",35000],["Price Comparison Website",27000],["Coupon/Deals Website",15000],["Affiliate Website",27000],["Freelancing Website",15000],["Online Earning Website",15000],["Crypto Website",27000],["Forex Website",27000],["Stock Market Website",27000],["Business Directory Website",27000],["Yellow Pages Website",27000],["Classified Website",27000],["OLX-style Buy/Sell Website",27000],["Rent Website",27000],["Hostel Website",27000],["PG Website",15000],["Marriage/Matrimonial Website",27000],["Dating Website",50000],["Chat Website",50000],["Q&A Website",18000],["Wiki Website",18000],["Dictionary Website",18000],["Translator Website",18000],["Language Learning Website",18000],["Kids Website",18000],["Cartoon Website",18000],["Coloring Pages Website",15000],["Puzzle Website",18000],["Sudoku Website",18000],["Chess Website",18000],["Fantasy Cricket Website",50000],["Prediction Website",50000],["Poll/Voting Website",15000],["Survey Website",27000],["Giveaway Website",15000],["Contest Website",15000],["Fan Page Website",18000],["Celebrity Website",18000],["Biography Website",18000],["History Website",18000],["Geography Website",18000],["Science Website",18000],["Space Website",18000],["Animals/Pets Website",15000],["Plants/Gardening Website",15000],["Agriculture Website",15000],["Farming Tips Website",18000],["Livestock Website",15000],["Poultry Website",15000],["Fish Farming Website",15000],["Beekeeping Website",15000],["Handicraft Website",15000],["Embroidery Website",15000],["Stitching/Tailoring Website",15000],["Salon Booking Website",27000],["Doctor Appointment Website",27000],["Hospital Booking Website",27000],["Lab Test Booking Website",27000],["Medicine Delivery Website",27000],["Grocery Delivery Website",27000],["Food Delivery Website",27000],["Restaurant Booking Website",27000],["Table Booking Website",27000],["Event Booking Website",27000],["Ticket Booking Website",27000],["Movie Ticket Website",27000],["Concert Website",15000],["Exhibition Website",15000],["Conference Website",15000],["Webinar Website",15000],["Workshop Website",15000],["Training Website",15000],["Certification Website",15000],["Internship Website",15000],["Career Website",15000],["CV/Resume Website",10000],["Personal Brand Website",10000],["Influencer Website",18000],["YouTuber Website",18000],["Streamer Website",18000],["Podcaster Website",18000],["Author Website",15000],["Artist Website",15000],["Singer Website",15000],["Band Website",15000],["DJ Website",15000],["Photographer Website",15000],["Makeup Artist Website",15000],["Mehndi Artist Website",15000],["Catering Website",15000],["Decoration Website",15000],["Tent Service Website",15000],["Sound System Website",15000],["Generator Rental Website",27000],["Car Rental Website",27000],["Bike Rental Website",27000],["Furniture Rental Website",27000],["Property Rental Website",27000],["Shop Rental Website",27000],["Office Space Website",15000],["Coworking Website",15000],["Storage Website",15000],["Moving/Packing Website",15000],["Pest Control Website",15000],["Water Tank Cleaning Website",15000],["AC Service Website",15000],["Fridge Repair Website",15000],["Washing Machine Repair Website",15000],["TV Repair Website",15000],["Laptop Repair Website",15000],["Bike Repair Website",15000],["Car Repair Website",15000],["Tyre Shop Website",35000],["Battery Shop Website",35000],["Spare Parts Website",15000],["Hardware Store Website",35000],["Paint Store Website",35000],["Sanitary Store Website",35000],["Electrical Store Website",35000],["Solar Store Website",35000],["UPS/Inverter Website",15000],["CCTV Store Website",35000],["Security Guard Website",20000],["Driver Service Website",15000],["Maid Service Website",15000],["Cook Service Website",15000],["Babysitter Website",15000],["Elder Care Website",15000],["Nursing Service Website",15000],["Physiotherapy Website",15000],["Yoga Website",15000],["Meditation Website",15000],["Weight Loss Website",15000],["Diet Plan Website",15000],["Nutrition Website",15000],["Mental Health Website",15000],["Counseling Website",15000],["Life Coach Website",15000],["Business Coach Website",15000],["Marketing Agency Website",20000],["Advertising Agency Website",20000],["Branding Agency Website",20000],["Logo Design Website",15000],["Graphic Design Website",15000],["Video Editing Website",18000],["Animation Website",15000],["3D Design Website",15000],["Architecture Website",20000],["Construction Website",20000],["Property Portal Website",27000],["Housing Society Website",15000],["Plot Sale Website",15000],["House Sale Website",15000],["Flat Sale Website",15000],["Shop Sale Website",15000],["Land Sale Website",15000],["Farm House Website",15000],["Warehouse Website",15000],["Factory Website",20000],["Industry Website",20000],["Manufacturing Website",20000],["Export Website",20000],["Import Website",20000],["Distributor Website",15000],["Dealer Website",15000],["Multi-level Marketing Website",15000],["Network Marketing Website",15000],["Direct Selling Website",15000],["M-commerce Website",35000],["Social Commerce Website",35000],["WhatsApp Store Website",35000],["Instagram Shop Website",35000],["Facebook Shop Website",35000],["TikTok Shop Website",35000]]; const catPriceHtml = '<section class="sec" id="category-prices"><div class="wrap"><h2>Har category ki price — A to Z</h2><p class="sub">Har website category ki alag starting price, market rate se 10% kam. Domain pehle saal included. Final fixed price kaam shuru hone se pehle bata di jati hai. Apni category ke card par click karke WhatsApp par order karein.</p><div class="grid3">' + CAT_PRICES.map((c) => '<a class="svc" href="https://wa.me/923038011826?text=' + encodeURIComponent('Assalam-o-Alaikum! Mujhe ' + c[0] + ' banwani hai PakWeb Studio se.') + '" rel="noopener"><span class="svc-ic">' + ICONS.biz + '</span><h3>' + c[0] + '</h3><p>Professional, mobile-friendly aur Google-ready website, made to order.</p><div class="price"><small>from</small> Rs <b>' + c[1].toLocaleString('en-US') + '</b></div><div class="incl">Domain included (first year)</div></a>').join('') + '</div></div></section>'; /* Google Business Profile Setup service (added 2026-12-22): Rs 6,000 standalone, FREE with any website package. */
const GBP_ITEMS = ['Business ka naam, category aur services mukammal set', 'Sahi timing, photos aur map par exact location', 'WhatsApp number aur call button, taake customer seedha rabta kare', 'Profile aap ke apne Google account par banti hai — hamesha aap ki property'];
const GBP_CTA = () => cta('Assalam-o-Alaikum! Mujhe Google Business Profile Setup chahiye PakWeb Studio se.', 'Google Profile Banwayein');
const gbpAside = () => '<aside class="svc-price"><small>Google Business Profile Setup</small><div class="price">Rs <b>6,000</b></div><div class="incl">Website package ke saath bilkul FREE</div>' + GBP_CTA() + '</aside>';

/* ---------- page: Home ---------- */
function home() {
  const cards = [['biz', 'Business Website', 'Show your shop or company professionally online.', '/services/#business'], ['store', 'Online Store', 'Sell products and get orders on WhatsApp.', '/services/#store'], ['blog', 'Blog / News Site', 'Publish articles and grow with Google.', '/services/#blog'], ['tools', 'Tools Website', 'Useful online tools that bring visitors.', '/services/#tools'], ['school', 'School Website', 'Admissions, notices and contact in one place.', '/services/#business'], ['person', 'Portfolio / Personal Site', 'Your work and CV, always online.', '/services/#business']];
  const why = [['Live sample before you pay', 'See your website working online first. Pay the second half only when you are happy.'], ['Fixed price, told in advance', 'No hidden charges. The final price is agreed before work starts.'], ['50% advance, 50% on delivery', 'A fair, simple payment plan for both sides.'], ['Full support on WhatsApp', 'Talk to the person who builds your site, in Urdu or English.']];
  const top = (offers.length ? '<div class="offers" id="offers">' + offers.map((o) => offerHtml(o)).join('') + '</div>' : ''); const body = ''
    + '<section class="hero"><div class="wrap hero-in"><div><span class="eyebrow">آپ کی اپنی ویب سائٹ · Made to order</span><h1>{{hero_title}}</h1><p class="lead">{{hero_sub}}</p><div class="btn-row"><a class="btn" href="/pricing/">See Prices</a><a class="btn btn-wa" href="{{wa_link}}" rel="noopener">' + ICONS.wa + 'Order on WhatsApp</a></div><p class="hero-note">Domain included in the first year · Free fast hosting · 50% advance only</p></div>'
    + '<div class="mock" aria-hidden="true"><div class="mock-bar"><i></i><i></i><i></i><span>yourbusiness.com</span></div><div class="mock-body"><div class="m-h"></div><div class="m-p"></div><div class="m-p s"></div><div class="m-grid"><div></div><div></div><div></div></div><div class="m-btn"></div></div></div></div></section>'
    + '<section class="sample-band"><div class="wrap"><span>See our live work: <strong>ZipTools — 46 free online tools</strong> and <strong>Pak Infos — news, articles & daily rates</strong></span><a class="btn btn-sm btn-o" href="https://ziptools-6in.pages.dev/" rel="noopener">Visit ZipTools</a><a class="btn btn-sm btn-o" href="https://pakinfos.pages.dev/" rel="noopener">Visit Pak Infos</a></div></section>'
    + '<section class="sec video-sec"><div class="wrap"><h2>Watch: Is your shop on Google?</h2><p class="sub">Every customer searches Google first. Watch how a professional website brings customers to your shop, restaurant or business in Pakistan.</p><div class="video-wrap"><video controls preload="none" poster="/uploads/pakweb-studio-explainer-poster-en.jpg" src="/uploads/pakweb-studio-website-explainer-english.mp4" title="PakWeb Studio video — why every business in Pakistan needs a website">Your browser does not support the video tag.</video></div><p class="video-cap">Business website Pakistan · website kaise banayein · online store · blog website — made to order by PakWeb Studio. <a href="/order/">Order your website</a></p></div></section>'
    + '<section class="sec video-sec alt"><div class="wrap"><h2>Watch: How a Website Works</h2><p class="sub">From a Google search to your first order — see exactly how a website works, step by step: domain, hosting, pages, trust and WhatsApp orders explained in simple words.</p><div class="video-wrap"><video controls preload="none" poster="/uploads/pakweb-how-it-works-poster.jpg" src="/uploads/pakweb-how-a-website-works.mp4" title="How a Website Works — from a Google search to your first order, by PakWeb Studio">Your browser does not support the video tag.</video></div><p class="video-cap">How a website works · domain and hosting explained · online orders on WhatsApp · website kaise kaam karti hai — by PakWeb Studio. <a href="/order/">Order your website</a></p></div></section>'
    + '<section class="sec video-sec"><div class="wrap"><h2>Watch: How to Order a Website</h2><p class="sub">Ordering your website takes four simple steps — visit our website, pick your package, message us on WhatsApp, and pay half advance. Watch the full process with a live preview of our website.</p><div class="video-wrap"><video controls preload="none" poster="/uploads/pakweb-how-to-order-poster.jpg" src="/uploads/pakweb-how-to-order-a-website.mp4" title="How to Order a Website — 4 simple steps, by PakWeb Studio">Your browser does not support the video tag.</video></div><p class="video-cap">How to order a website · website kaise banwayein · website banwane ka kharcha · order website online Pakistan — by PakWeb Studio. <a href="/order/">Order your website</a></p></div></section>'
    + '<section class="sec"><div class="wrap"><h2>What we build</h2><p class="sub">Every website is mobile-friendly, fast and ready for Google.</p><div class="grid3">' + cards.map((c) => '<a class="svc" href="' + c[3] + '"><span class="svc-ic">' + ICONS[c[0]] + '</span><h3>' + c[1] + '</h3><p>' + c[2] + '</p></a>').join('') + '</div></div></section>'
    + catPriceHtml + '<section class="sec alt" id="google-profile"><div class="wrap"><div class="svc-row"><div><div class="pack-ic">' + ICONS.pin + '</div><h2>Google Business Profile Setup</h2><p class="sub">Customer pehle Google par search karta hai. Agar aap ke business ki Google profile nahi hai, ya adhoori hai, to customer aap ko dhoond hi nahi pata. Hum aap ki Google profile mukammal setup kar dete hain:</p><ul class="ticks">' + GBP_ITEMS.map((i) => '<li>' + ICONS.check + i + '</li>').join('') + '</ul></div>' + gbpAside() + '</div></div></section>'
    + '<section class="sec"><div class="wrap"><h2>Why choose PakWeb Studio</h2><div class="grid4">' + why.map((w) => '<div class="why"><span class="why-ic">' + ICONS.check + '</span><h3>' + w[0] + '</h3><p>' + w[1] + '</p></div>').join('') + '</div></div></section>'
    + '<section class="sec alt"><div class="wrap"><h2>How it works</h2><p class="sub">Three simple steps. Full details on the <a href="/order/">How to Order</a> page.</p><ol class="steps">' + stepsHtml() + '</ol><div class="center">' + cta('Assalam-o-Alaikum! I want a website from PakWeb Studio.', 'Start on WhatsApp') + '</div></div></section>'
    + '<section class="sec"><div class="wrap"><h2>From the blog</h2><p class="sub">Simple guides for business owners in Pakistan.</p><div class="posts">' + blog.slice(0, 3).map(postCard('/blog/')).join('') + '</div><div class="center"><a class="btn btn-o" href="/blog/">All articles</a></div></div></section>';
  layout({
    path: '/', pri: '1.0', title: 'PakWeb Studio — Professional Website Banwayein | Websites for Pakistan Businesses',
    desc: 'PakWeb Studio makes business websites, online stores, blogs and tool websites in Pakistan. Domain included for the first year, fixed prices, order on WhatsApp.',
    body, top,
    ld: [{ '@context': 'https://schema.org', '@type': 'ProfessionalService', name: S.site_name, url: SITE + '/', description: S.hero_sub, areaServed: 'PK', email: S.email, telephone: S.whatsapp, priceRange: 'Rs ' + S.price_business + ' – Rs ' + S.price_store + '+', sameAs: [S.channel] }, { '@context': 'https://schema.org', '@type': 'VideoObject', name: 'Is Your Shop on Google? Why Every Business in Pakistan Needs a Website — PakWeb Studio', description: 'Explainer video by PakWeb Studio: every customer searches Google first, and a business without a website loses customers. Business website Pakistan, website kaise banayein, website banwane ka kharcha, online store, blog website, tools website — professional websites made to order in Pakistan.', thumbnailUrl: [SITE + '/uploads/pakweb-studio-explainer-poster-en.jpg'], uploadDate: '2026-12-08', duration: 'PT1M24S', contentUrl: SITE + '/uploads/pakweb-studio-website-explainer-english.mp4', embedUrl: SITE + '/', inLanguage: 'en', publisher: { '@type': 'Organization', name: S.site_name, url: SITE + '/' } }, { '@context': 'https://schema.org', '@type': 'VideoObject', name: 'How a Website Works — From a Google Search to Your First Order | PakWeb Studio', description: 'Detailed explainer video by PakWeb Studio: how a website works step by step — a customer searches Google, clicks your website, your domain and hosting deliver the pages, he checks services, prices and gallery, builds trust, and orders on WhatsApp. Your website works 24/7, even while you sleep. Domain and hosting explained, website kaise kaam karti hai, business website Pakistan, online store orders.', thumbnailUrl: [SITE + '/uploads/pakweb-how-it-works-poster.jpg'], uploadDate: '2026-12-08', duration: 'PT3M35S', contentUrl: SITE + '/uploads/pakweb-how-a-website-works.mp4', embedUrl: SITE + '/', inLanguage: 'en', publisher: { '@type': 'Organization', name: S.site_name, url: SITE + '/' } }, { '@context': 'https://schema.org', '@type': 'VideoObject', name: 'How to Order a Website — 4 Simple Steps | PakWeb Studio', description: 'How to order a website from PakWeb Studio, step by step with a live website preview: visit pakwebstudio.pages.dev, pick your package (business website, blog, tools website or online store — domain included for the first year), tap the WhatsApp order button and tell us about your business, pay 50% advance and work starts, see your website live, pay the rest — the website and domain are 100% yours. Website kaise banwayein, website banwane ka kharcha, order website online Pakistan, business website Pakistan.', thumbnailUrl: [SITE + '/uploads/pakweb-how-to-order-poster.jpg'], uploadDate: '2026-12-10', duration: 'PT1M10S', contentUrl: SITE + '/uploads/pakweb-how-to-order-a-website.mp4', embedUrl: SITE + '/', inLanguage: 'en', publisher: { '@type': 'Organization', name: S.site_name, url: SITE + '/' } }],
  });
}
function stepsHtml() {
  return [['Message us on WhatsApp', 'Tell us what type of website you need.'], ['Pay 50% advance', 'When the details are final, you pay half and the work starts.'], ['See it live, pay the rest', 'We show your finished website live. You pay the remaining 50% after that.']].map((s, i) => '<li><span class="num">' + (i + 1) + '</span><div><h3>' + s[0] + '</h3><p>' + s[1] + '</p></div></li>').join('');
}

/* ---------- post cards / content collections ---------- */
const blog = loadCollection('blog');
const guides = loadCollection('guides');
const facts = loadCollection('facts');
const postCard = (base) => (p) => '<a class="post" href="' + base + p.slug + '/">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : '') + '<small>' + fmtDate(p.date) + '</small><h3>' + esc(p.title) + '</h3><p>' + esc(p.description || '') + '</p><em>Read more →</em></a>';

function collectionPages(list, base, label, singular) {
  layout({
    path: base, title: label + ' — ' + S.site_name, pri: '0.8',
    desc: label === 'Blog' ? 'Simple, helpful articles about websites, domains, hosting and prices for business owners in Pakistan. Website kaise banayein, website banwane ka kharcha and more.' : 'Short ' + label.toLowerCase() + ' from ' + S.site_name + ' for Pakistani business owners.',
    body: head(label, label === 'Blog' ? 'Website kaise banayein, kharcha, domain, hosting — sab kuch asaan zabaan mein.' : 'Short and useful, updated by PakWeb Studio.', '<div class="tabs"><a href="/blog/"' + (label === 'Blog' ? ' class="on"' : '') + '>Blog</a><a href="/guides/"' + (label === 'Guides' ? ' class="on"' : '') + '>Guides</a><a href="/facts/"' + (label === 'Facts' ? ' class="on"' : '') + '>Facts</a></div>')
      + '<section class="sec"><div class="wrap">' + (list.length ? '<div class="posts">' + list.map(postCard(base)).join('') + '</div>' : '<p class="sub">New posts are coming soon.</p>') + '<div class="center gap">' + chanBtn + '</div></div></section>',
    ld: [crumbs([['Home', '/'], [label, base]])],
  });
  list.forEach((p, n) => {
    const html = md(p.body);
    const url = SITE + base + p.slug + '/';
    const others = list.filter((q) => q.slug !== p.slug);
    const rel = others.length ? Array.from({ length: Math.min(3, others.length) }, (_, k) => others[(n + k) % others.length]) : [];
    const art = '<article class="wrap narrow art"><nav class="crumbs"><a href="/">Home</a> › <a href="' + base + '">' + label + '</a></nav><h1>' + esc(p.title) + '</h1><div class="meta">' + fmtDate(p.date) + ' · ' + readMins(html) + ' min read · By ' + S.site_name + '</div>'
      + (p.description ? '<p class="lead">' + esc(p.description) + '</p>' : '') + (p.image ? '<img class="hero-img" src="' + esc(p.image) + '" alt="' + esc(p.title) + '">' : '')
      + '<div class="prose">' + html + '</div>'
      + '<div class="cta-box"><div><strong>Want a website like this?</strong><p>See <a href="/pricing/">our prices</a> or message us now. Domain included for the first year.</p></div><div class="btn-row">' + cta('Assalam-o-Alaikum! I read your article "' + p.title + '". I want a website from PakWeb Studio.') + chanBtn + '</div></div>'
      + (rel.length ? '<div class="more"><h2>Keep reading</h2><div class="posts">' + rel.map(postCard(base)).join('') + '</div></div>' : '') + '</article>';
    layout({
      path: base + p.slug + '/', title: p.title + ' | ' + S.site_name, desc: p.description || p.title, og: 'article', body: art, date: iso(p.date),
      ld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.description || '', datePublished: iso(p.date), dateModified: iso(p.date), mainEntityOfPage: url, image: p.image ? SITE + p.image : SITE + '/og.png', author: { '@type': 'Organization', name: S.site_name }, publisher: { '@type': 'Organization', name: S.site_name, url: SITE + '/' } }, crumbs([['Home', '/'], [label, base], [p.title, base + p.slug + '/']])],
    });
  });
}

/* ---------- other pages ---------- */
function services() {
  const note = '<div class="note"><strong>Note:</strong> These are starting prices. Your final fixed price is told before work starts — no extra charges later. Your domain is registered in <b>YOUR name</b> and stays your property; from the second year you only pay the domain renewal (about Rs {{renewal}}/year), hosting stays free.</div>';
  const includes = ['Mobile-friendly design', 'Fast loading', 'Basic SEO (Google-ready)', 'Contact / WhatsApp button', 'Help with domain + free Cloudflare hosting setup'];
  const sections = PACKS.map((p) => '<section class="svc-sec" id="' + p.id + '"><div class="wrap svc-row"><div><div class="pack-ic">' + ICONS[p.icon] + '</div><h2>' + p.name + '</h2><p>' + p.desc + '</p><ul class="ticks">' + p.items.map((i) => '<li>' + ICONS.check + i + '</li>').join('') + '</ul></div><aside class="svc-price"><small>Starting from</small><div class="price">Rs <b>' + p.price + '</b></div><div class="incl">Domain included, first year</div>' + cta('Assalam-o-Alaikum! I want to order the "' + p.name + '" package from PakWeb Studio.', 'Order this package') + '</aside></div></section>').join('');
  layout({
    path: '/services/', title: 'Website Services — Business, Store, Blog, Tools, Google Profile | ' + S.site_name, pri: '0.9',
    desc: 'Website services in Pakistan: business website, online store, blog, tools website, school and portfolio sites, plus Google Business Profile Setup for Rs 6,000 (free with any website package). Domain included for the first year. Fixed prices.',
    body: head('Our services', 'Business sites, online stores, blogs, tool websites, school and portfolio sites — aur Google Business Profile Setup. All website prices include your own domain for the first year.')
      + sections
      + '<section class="svc-sec" id="google-profile"><div class="wrap svc-row"><div><div class="pack-ic">' + ICONS.pin + '</div><h2>Google Business Profile Setup</h2><p>Customer pehle Google par search karta hai. Agar aap ke business ki Google profile nahi hai, ya adhoori hai — ghalat timing, photo nahi, number purana — to customer aap ko dhoond hi nahi pata. Hum aap ki Google profile mukammal setup kar dete hain, taake Google search aur map par aap ka business sahi maloomat ke saath nazar aaye.</p><ul class="ticks">' + GBP_ITEMS.map((i) => '<li>' + ICONS.check + i + '</li>').join('') + '</ul></div>' + gbpAside() + '</div></section>'
      + '<section class="sec alt" id="school"><div class="wrap"><h2>School and portfolio websites</h2><p>School websites and personal portfolio / CV sites are built on the Simple Business package. Tell us what you need and we confirm the fixed price before starting.</p></div></section>'
      + catPriceHtml + '<section class="sec"><div class="wrap"><h2>Every website includes</h2><ul class="ticks cols">' + includes.map((i) => '<li>' + ICONS.check + i + '</li>').join('') + '</ul>' + note + '<div class="center">' + cta('Assalam-o-Alaikum! I want a website from PakWeb Studio.') + '</div></div></section>',
    ld: [crumbs([['Home', '/'], ['Services', '/services/']])],
  });
}
function pricing() {
  layout({
    path: '/pricing/', title: 'Website Price in Pakistan — Packages from Rs ' + S.price_business + ' | ' + S.site_name, pri: '0.9',
    desc: 'Website banwane ka kharcha: business website from Rs ' + S.price_business + ', blog Rs ' + S.price_blog + ', tools website Rs ' + S.price_tools + ', online store Rs ' + S.price_store + '. Domain included for the first year.',
    body: head('Pricing', 'Honest starting prices. Your own domain for the first year is <b>included</b> in every package.')
      + (offers.length ? '<section class="sec tight"><div class="wrap">' + offers.map((o) => offerHtml(o, true)).join('') + '</div></section>' : '')
      + '<section class="sec"><div class="wrap"><div class="grid4 packs">' + PACKS.map((p) => packCard(p, true)).join('') + '</div>'
      + catPriceHtml + '<div class="note"><strong>Add-on service — Google Business Profile Setup: Rs 6,000.</strong> Aap ke business ki Google profile mukammal setup: naam, category, timing, photos, services, map location aur WhatsApp number — profile aap ke apne Google account par banti hai. <b>Kisi bhi website package ke saath ye bilkul FREE hai.</b> <a href="/services/#google-profile">Tafseel dekhein</a></div>'
      + '<div class="center gap">' + GBP_CTA() + '</div>'
      + '<div class="note"><strong>Important:</strong> These are starting prices. Your final fixed price is told before work starts — no extra charges later. Your domain is registered in <b>YOUR name</b> and stays your property; from the second year you only pay the domain renewal (about Rs {{renewal}}/year), hosting stays free. Payment: 50% advance, 50% after you see the live site.</div></div></section>',
    ld: [crumbs([['Home', '/'], ['Pricing', '/pricing/']])],
  });
}
function samples() {
  layout({
    path: '/samples/', title: 'Our Work — Live Website Samples | ' + S.site_name, desc: 'See live websites made by PakWeb Studio: ZipTools, a free online tools website with 46 tools, and Pak Infos, a news and articles website with daily rates.', pri: '0.6',
    body: head('Samples', 'Look at real, live work before you order.')
      + '<section class="sec"><div class="wrap"><div class="grid3"><article class="sample"><div class="shot"><div class="shot-bar"><i></i><i></i><i></i></div><div class="shot-body"><strong>ZipTools</strong><span>46 free online tools</span><div class="chips"><b>PDF</b><b>Image</b><b>Video</b><b>Money</b><b>Text</b></div></div></div><h3>ZipTools</h3><p>A tools website with 46 free online tools, per-tool pages for Google, a blog and a mobile-first design.</p><a class="btn btn-sm" href="https://ziptools-6in.pages.dev/" rel="noopener">Visit live site</a></article>'
      + '<article class="sample"><div class="shot"><div class="shot-bar"><i></i><i></i><i></i></div><div class="shot-body"><strong>Pak Infos</strong><span>News, articles & daily rates</span><div class="chips"><b>News</b><b>Cricket</b><b>Gold Rate</b><b>Guides</b><b>Jobs</b></div></div></div><h3>Pak Infos</h3><p>A news and articles website with world news, cricket, daily gold/dollar/petrol rates, guides and categories — updated every day.</p><a class="btn btn-sm" href="https://pakinfos.pages.dev/" rel="noopener">Visit live site</a></article>'
      + '<article class="sample empty"><div class="slot">Your website can be here</div><h3>Your website</h3><p>Shop, school, company or portfolio — we build it.</p>' + cta('Assalam-o-Alaikum! I want a website from PakWeb Studio.', 'Order yours') + '</article></div></div></section>',
    ld: [crumbs([['Home', '/'], ['Samples', '/samples/']])],
  });
}
function order() {
  layout({
    path: '/order/', title: 'How to Order a Website — 3 Simple Steps | ' + S.site_name, pri: '0.8',
    desc: 'How to order a website from PakWeb Studio: message on WhatsApp, pay 50% advance, see your site live, then pay the remaining 50%.',
    body: head('How to order', 'Three simple steps. No hidden charges.')
      + '<section class="sec"><div class="wrap narrow"><ol class="steps big">' + [['Message on WhatsApp', 'Tell us what type of website you need.'], ['Pay 50% advance', 'When the details are final, pay 50% advance — work starts.'], ['See it live, pay the rest', 'The website is shown live when ready. Pay the remaining 50% after that.']].map((s, i) => '<li><span class="num">' + (i + 1) + '</span><div><h3>' + s[0] + '</h3><p>' + s[1] + '</p></div></li>').join('') + '</ol>'
      + '<div class="note warn"><strong>Payment:</strong> Payment via bank transfer / SadaPay — details are shared on WhatsApp at order time. Never pay anyone using our name on any other number.</div>'
      + '<div class="center">' + cta('Assalam-o-Alaikum! I want a website from PakWeb Studio.', 'Start on WhatsApp') + '</div></div></section>',
    ld: [crumbs([['Home', '/'], ['How to Order', '/order/']])],
  });
}
const FAQ = [
  ['How long does a website take?', 'A simple site takes 3–5 days. A store or tools site takes 7–14 days. The exact time is confirmed when you order.'],
  ['Is the domain included?', 'Yes. Your own domain for the first year is included in the price, and it is registered in YOUR name so it stays your property. Hosting on Cloudflare Pages is free. From the second year you only pay the domain renewal, about Rs {{renewal}}/year. A proper domain also matters because without your own domain your site cannot run Google AdSense ads later.'],
  ['Do I pay the full amount first?', 'No. You pay 50% advance, and the other 50% after you see the live site.'],
  ['Can you update my site later?', 'Yes. Small updates and bigger changes are both available. The price is told in advance.'],
  ['In which language will my website be?', 'English, Urdu, or both — your choice.'],
];
function faq() {
  layout({
    path: '/faq/', title: 'Website FAQ — Cost, Domain, Time, Payment | ' + S.site_name, pri: '0.6',
    desc: 'Answers to common questions: how long a website takes, whether the domain is included, advance payment, updates and language.',
    body: head('Frequently asked questions', 'Short, honest answers.') + '<section class="sec"><div class="wrap narrow faq">' + FAQ.map((f) => '<details><summary>' + f[0] + '</summary><p>' + f[1] + '</p></details>').join('') + '<div class="center gap">' + cta('Assalam-o-Alaikum! I have a question about a website.', 'Ask on WhatsApp') + '</div></div></section>',
    ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1].replace(/\{\{renewal\}\}/g, S.renewal) } })) }, crumbs([['Home', '/'], ['FAQ', '/faq/']])],
  });
}
function contact() {
  layout({
    path: '/contact/', title: 'Contact PakWeb Studio — Order on WhatsApp', pri: '0.7',
    desc: 'Contact PakWeb Studio on WhatsApp or email to order your website. ' + S.hours,
    body: head('Contact us', 'The fastest way is WhatsApp. {{hours}}')
      + '<section class="sec"><div class="wrap contact"><div class="c-card"><a class="btn btn-wa big" href="{{wa_link}}" rel="noopener">' + ICONS.wa + 'Chat on WhatsApp</a><p class="c-line"><strong>WhatsApp:</strong> {{whatsapp}}</p><p class="c-line"><strong>Email:</strong> <a href="mailto:{{email}}">{{email}}</a></p><p class="c-line">{{hours}}</p><div class="gap">' + chanBtn + '</div><div class="gap"><a class="btn big" href="{{facebook}}" target="_blank" rel="noopener">Facebook Page</a></div><div class="gap"><a class="btn big" href="{{youtube}}" target="_blank" rel="noopener">YouTube @PakWebStudio</a></div></div>'
      + '<form class="c-form" id="orderform" data-wa="https://wa.me/{{wa_digits}}" novalidate><h2>Send your order details</h2><p class="muted">The form opens WhatsApp with your details already written.</p>'
      + '<label>Name<input name="name" required autocomplete="name"></label><label>Phone / WhatsApp<input name="phone" inputmode="tel" required autocomplete="tel"></label>'
      + '<label>Website type<select name="type"><option>Simple Business / Portfolio Website</option><option>Blog / News Website</option><option>Tools Website</option><option>Online Store (E-commerce)</option><option>School Website</option><option>Not sure</option></select></label>'
      + '<label>Message<textarea name="msg" rows="4"></textarea></label><button class="btn" type="submit">' + ICONS.wa + 'Send on WhatsApp</button></form></div></section>',
    ld: [crumbs([['Home', '/'], ['Contact', '/contact/']])],
  });
}
function legal(slug, title, desc, inner) {
  layout({ path: '/' + slug + '/', title: title + ' | ' + S.site_name, desc, pri: '0.3', body: head(title, '') + '<section class="sec"><div class="wrap narrow prose">' + inner + '</div></section>', ld: [crumbs([['Home', '/'], [title, '/' + slug + '/']])] });
}
function legalPages() {
  legal('privacy', 'Privacy Policy', 'How PakWeb Studio handles your information.',
    '<p>Last updated: ' + fmtDate(new Date()) + '</p><h2>What we collect</h2><p>This website has no sign-up and no accounts. When you contact us on WhatsApp or email, we receive the details you send (such as your name, phone number and what website you need). The order form on the Contact page only opens WhatsApp with your text; it does not store anything on our server.</p><h2>How we use it</h2><p>We use your details only to answer you, make your quote and build your website. We do not sell your information.</p><h2>Cookies and analytics</h2><p>This site does not set tracking cookies. Third-party services you open from here (WhatsApp, Cloudflare) have their own policies.</p><h2>Your domain</h2><p>If we register a domain for you, it is registered in your name.</p><h2>Contact</h2><p>Questions about this policy: <a href="mailto:{{email}}">{{email}}</a>.</p>');
  legal('terms', 'Terms of Service', 'Order, payment, delivery and revision terms of PakWeb Studio.',
    '<p>Last updated: ' + fmtDate(new Date()) + '</p><h2>Orders and price</h2><p>The final fixed price is agreed on WhatsApp before work starts. Prices on this website are starting prices.</p><h2>Payment</h2><p>50% advance when the details are final, and the remaining 50% after the live website is shown to you. Payment details are shared on WhatsApp at order time. Never pay anyone using our name on any other number.</p><h2>Delivery</h2><p>Delivery time depends on the website type and is confirmed when you order. Delays caused by late content or replies from the customer move the date.</p><h2>Revisions</h2><p>Reasonable corrections to the agreed work are included. New pages or new features beyond the agreement are quoted separately in advance.</p><h2>Domain and ownership</h2><p>The first-year domain is included in the package price and is registered in the customer’s name. It stays the customer’s property. From the second year the customer pays the domain renewal. Hosting on Cloudflare Pages is free.</p><h2>Refunds</h2><p>If we cannot deliver the agreed work, the advance for the undelivered part is returned. Once the final website is delivered and approved, the order is complete.</p><h2>Contact</h2><p><a href="mailto:{{email}}">{{email}}</a> or WhatsApp {{whatsapp}}.</p>');
}

/* ---------- run ---------- */
rmrf(OUT); fs.mkdirSync(OUT, { recursive: true });
home(); services(); pricing(); samples(); order(); faq(); contact(); legalPages();
collectionPages(blog, '/blog/', 'Blog');
collectionPages(guides, '/guides/', 'Guides');
collectionPages(facts, '/facts/', 'Facts');
copyDir(path.join(ROOT, 'static'), OUT);
copyDir(path.join(ROOT, 'admin'), path.join(OUT, 'admin'));
fs.writeFileSync(path.join(OUT, '404.html'), fill('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | {{site_name}}</title><meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css?v=20261231"></head><body><main class="wrap narrow center" style="padding:90px 16px"><h1>Page not found</h1><p class="lead">This page does not exist.</p><p><a class="btn" href="/">Go to Home</a></p></main></body></html>'));
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ' + SITE + '/sitemap.xml\n');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + pages.map((p) => '  <url><loc>' + SITE + p.path + '</loc><lastmod>' + p.date + '</lastmod><priority>' + p.pri + '</priority></url>').join('\n') + '\n</urlset>\n');
fs.writeFileSync(path.join(OUT, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: SAMEORIGIN\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n\n/style.css\n  Cache-Control: public, max-age=3600\n/app.js?v=20261231?v=20261231\n  Cache-Control: public, max-age=3600\n/admin/*\n  X-Robots-Tag: noindex\n');
console.log('PakWeb Studio built: ' + pages.length + ' pages (' + blog.length + ' blog, ' + guides.length + ' guides, ' + facts.length + ' facts, ' + offers.length + ' active offers)');
