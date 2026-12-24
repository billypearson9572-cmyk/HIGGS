/* Voltara's layer on a preview: the "Is this your business?" panel. Sends nothing by itself. */
(function () {
  var V = { name: 'Voltara Digital', email: 'info@voltaradigital.com', site: 'https://voltaradigital.com', growthUrl: 'https://voltaradigital.com/growth', price: '£300 a month', claimPaymentLink: '' };
  var data = {};
  try { data = JSON.parse(document.getElementById('vd-data').textContent) || {}; } catch (e) {}
  var biz = data.business || document.title.replace(/\s*\(concept preview\)\s*$/, '');
  var slug = data.slug || location.pathname.split('/').filter(Boolean)[0] || '';
  var dlg;
  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'vd-panel';
    var subject = encodeURIComponent('This is my business: ' + biz);
    var body = encodeURIComponent('Hi, I run ' + biz + ' and I have seen the website you made (' + location.href + ').\n\nMy name:\nBest number to reach me:\n');
    dlg.innerHTML = '<div class="vd-panel__in"><button type="button" class="vd-panel__close">Close</button>' +
      '<h2>Is this your business?</h2>' +
      '<p>We built this site for ' + esc(biz) + ' to show what it could look like. It is yours if you want it.</p>' +
      '<ul><li>We check every word and photo with you, then put it on your own domain</li><li>Enquiries go straight to your phone and inbox</li><li>An AI receptionist and missed-call text back, so no enquiry is lost</li><li>Card payments through your own Stripe account, if you want them</li></ul>' +
      '<p><span class="vd-panel__price">' + V.price + '.</span> No setup fee, no contract, cancel anytime.</p>' +
      '<p><a class="vd-panel__go" href="mailto:' + V.email + '?subject=' + subject + '&body=' + body + '">Yes, make this website mine</a></p>' +
      '<p><a href="' + V.growthUrl + '">What is included</a> &nbsp; <a href="mailto:' + V.email + '?subject=' + encodeURIComponent('Remove preview: ' + slug) + '">Take this page down</a> (same day, no questions)</p></div>';
    document.body.appendChild(dlg);
    dlg.querySelector('.vd-panel__close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function open(note) {
    if (!dlg) build();
    var n = dlg.querySelector('.vd-panel__note');
    if (n) n.remove();
    if (note) {
      n = document.createElement('p'); n.className = 'vd-panel__note'; n.textContent = note;
      dlg.querySelector('h2').after(n);
    }
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-vd-open="owner"]');
    if (t) open('');
  });
  /* A pay button pressed in a preview: nothing is charged, the panel says what it does on the live site. */
  document.addEventListener('vd:demo', function (e) {
    if (!e.detail || e.detail.kind !== 'pay') return;
    e.preventDefault();
    open('Payments are switched off on this preview. On the live site this button takes a card payment straight into your own Stripe account: deposits, invoices or fixed-price jobs.');
  });
})();
