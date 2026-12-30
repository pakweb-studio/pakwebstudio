/* PakWeb Studio — tiny site script (menu, order form, offer dates) */
(function () {
  var b = document.getElementById('burger'), n = document.getElementById('nav');
  if (b && n) {
    b.addEventListener('click', function () {
      var o = n.classList.toggle('open');
      b.setAttribute('aria-expanded', o ? 'true' : 'false');
    });
    n.addEventListener('click', function (e) { if (e.target.closest('a')) { n.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } });
  }

  /* Offers switch themselves off outside their dates */
  document.querySelectorAll('.offer').forEach(function (el) {
    var now = Date.now(), s = el.getAttribute('data-start'), e = el.getAttribute('data-end');
    var st = s ? Date.parse(s) : NaN, en = e ? Date.parse(e) : NaN;
    if ((!isNaN(st) && now < st) || (!isNaN(en) && now > en + 86399000)) el.style.display = 'none';
  });
  var wrap = document.getElementById('offers');
  if (wrap && !Array.prototype.some.call(wrap.children, function (c) { return c.style.display !== 'none'; })) wrap.style.display = 'none';

  /* Live offer countdown */ document.querySelectorAll('.offer-countdown').forEach(function (el) { var end = Date.parse(el.getAttribute('data-countdown-end') || ''); if (isNaN(end)) { el.style.display = 'none'; return; } function pad(n) { return (n < 10 ? '0' : '') + n; } function tick() { var diff = Math.max(0, end - Date.now()); el.querySelector('[data-cd="d"]').textContent = pad(Math.floor(diff / 86400000)); el.querySelector('[data-cd="h"]').textContent = pad(Math.floor(diff / 3600000) % 24); el.querySelector('[data-cd="m"]').textContent = pad(Math.floor(diff / 60000) % 60); el.querySelector('[data-cd="s"]').textContent = pad(Math.floor(diff / 1000) % 60); } tick(); setInterval(tick, 1000); }); /* Order form -> opens WhatsApp with the details */
  var f = document.getElementById('orderform');
  if (f) {
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var name = f.elements.name, phone = f.elements.phone, ok = true;
      [name, phone].forEach(function (i) { var bad = !i.value.trim(); i.classList.toggle('err', bad); if (bad) ok = false; });
      if (!ok) return;
      var msg = 'Assalam-o-Alaikum! I want a website from PakWeb Studio.\n\nName: ' + name.value.trim() +
        '\nPhone / WhatsApp: ' + phone.value.trim() +
        '\nWebsite type: ' + f.elements.type.value +
        (f.elements.msg.value.trim() ? '\nMessage: ' + f.elements.msg.value.trim() : '');
      window.open(f.getAttribute('data-wa') + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    });
  }
})();
