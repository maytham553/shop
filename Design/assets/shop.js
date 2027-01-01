/* Prototype behaviour only: language, accent color, and the few controls that need to react.
   ?lang=en|ar, ?accent=hex and ?role=sales are carried from screen to screen. ?from= is the screen to return to. */
(() => {
  const query = new URLSearchParams(location.search);
  const lang = LOCALES[query.get('lang')] ? query.get('lang') : 'ar';
  const text = LOCALES[lang];
  const money = (n) => text['money'].replace('{n}', Number(n).toLocaleString('en-US'));
  const fill = (key, params) => text[key].replace(/\{(\w+)\}/g, (_, p) => (p.startsWith('m_') ? money(params[p]) : params[p]));
  const root = document.documentElement;
  root.lang = lang;
  root.dir = text['dir'];
  if (/^[0-9a-f]{6}$/i.test(query.get('accent') || '')) root.style.setProperty('--color-accent', '#' + query.get('accent'));

  const translate = (part) => {
    for (const el of part.querySelectorAll('[data-t]')) el.textContent = fill(el.dataset.t, JSON.parse(el.dataset.p || '{}'));
    for (const el of part.querySelectorAll('[data-a]')) for (const [attr, key] of Object.entries(JSON.parse(el.dataset.a))) el.setAttribute(attr, fill(key, {}));
    for (const inner of part.querySelectorAll('template')) translate(inner.content);
  };
  translate(document);
  const drawMoney = (el) => { el.textContent = money(el.dataset.money); };
  document.querySelectorAll('[data-money]').forEach(drawMoney);
  if (query.get('role') === 'sales') {
    document.querySelectorAll('[data-main]').forEach((el) => el.remove());
    document.querySelectorAll('[data-sales]').forEach((el) => { el.hidden = false; });
    document.body.classList.toggle('has-nav', !!document.querySelector('.nav.phone'));
  }

  /* the select with search: opens with a click or the arrows, filters while typing, Enter picks, Escape closes */
  const simple = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/ى|ی/g, 'ي').replace(/ک/g, 'ك').replace(/ة/g, 'ه');
  const otherNames = (code) => ['ar', 'en'].map((l) => { try { return simple(new Intl.DisplayNames([l], { type: 'language' }).of(code)).split(/[\s()،-]+/).map((w) => w.replace(/^ال/, '')); } catch { return []; } }).flat();
  for (const box of document.querySelectorAll('[data-picker]')) {
    const field = box.querySelector('button'), panel = box.querySelector('.panel'), input = panel.querySelector('input'), list = panel.querySelector('ul'), none = panel.querySelector('p');
    const options = [...list.children];
    const names = options.map((o) => [simple(o.textContent), ...(box.dataset.picker === 'lang' ? otherNames(o.dataset.code) : [])]);
    const shown = () => options.filter((o) => !o.hidden);
    let at = null;
    const mark = (option) => {
      at?.classList.remove('at');
      at = option || null;
      at?.classList.add('at');
      if (!at) return input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-activedescendant', at.id);
      list.scrollTop = Math.min(Math.max(list.scrollTop, at.offsetTop + at.offsetHeight - list.offsetTop - list.clientHeight), at.offsetTop - list.offsetTop);
    };
    const filter = () => {
      const q = simple(input.value.trim()), bare = q.replace(/^ال/, '');
      options.forEach((o, i) => { o.hidden = !!q && !names[i][0].includes(q) && !(bare && names[i].slice(1).some((n) => n.startsWith(bare))); });
      list.hidden = !shown().length;
      none.hidden = !list.hidden;
      mark(q ? shown()[0] : options.find((o) => o.getAttribute('aria-selected') === 'true'));
    };
    const open = (typed = '') => {
      panel.hidden = false;
      field.setAttribute('aria-expanded', 'true');
      input.value = typed;
      filter();
      panel.classList.remove('up');
      const room = field.getBoundingClientRect(), nav = document.querySelector('.nav.phone')?.offsetHeight || 0;
      panel.classList.toggle('up', innerHeight - nav - room.bottom < panel.offsetHeight + 8 && room.top - 64 > panel.offsetHeight + 8);
    };
    const close = (focus) => {
      panel.hidden = true;
      field.setAttribute('aria-expanded', 'false');
      if (focus) field.focus();
    };
    const pick = (option) => {
      options.forEach((o) => o.setAttribute('aria-selected', String(o === option)));
      box.querySelector('[type=hidden]').value = option.dataset.code;
      const [name, above] = option.querySelectorAll('bdi'), label = document.createElement(name ? 'bdi' : 'span');
      label.textContent = name ? (above ? above.textContent + ' › ' : '') + name.textContent : option.textContent;
      if (option.lang) label.lang = option.lang;
      field.querySelector('[data-label]').replaceChildren(label);
      if (order) order.hidden = option.dataset.code !== first;
    };
    const order = box.dataset.picker === '' && document.querySelector('[data-order]'), first = box.querySelector('[type=hidden]').value;
    const start = () => {
      open();
      panel.scrollIntoView({ block: 'nearest' });
      if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });  // on a phone the keyboard would cover the list
    };
    field.addEventListener('click', () => (panel.hidden ? start() : close(true)));
    field.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      if (panel.hidden) open();
      input.focus();
    });
    input.addEventListener('input', filter);
    input.addEventListener('keydown', (e) => {
      const all = shown(), i = all.indexOf(at);
      if (e.key === 'ArrowDown') mark(all[Math.min(i + 1, all.length - 1)]);
      else if (e.key === 'ArrowUp') mark(all[Math.max(i - 1, 0)]);
      else if (e.key === 'Enter') { if (at) { pick(at); close(true); } }
      else return;
      e.preventDefault();
    });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); close(true); } });
    list.addEventListener('click', (e) => { const option = e.target.closest('li'); if (option) { pick(option); close(true); } });
    box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(); });
    document.addEventListener('click', (e) => { if (!box.contains(e.target) && !panel.hidden) close(); });
    if (field.id.startsWith('mylang')) pick(options.find((o) => o.dataset.code === lang));
    if ('show' in box.dataset) open(box.dataset.show);
  }

  /* links */
  const here = location.pathname.split('/').pop().replace('.html', '');
  const url = (file, more = {}) => {
    const next = new URLSearchParams(more);
    for (const k of ['lang', 'accent', 'role']) if (query.get(k)) next.set(k, query.get(k));
    return file + '.html' + (String(next) ? '?' + next : '');
  };
  for (const a of document.querySelectorAll('a[href$=".html"]')) {
    let file = a.getAttribute('href').replace('.html', '');
    const more = {};
    if ('return' in a.dataset && query.get('from')) {
      file = query.get('from').replace(/[^\w-]/g, '');
      if (a.dataset.return) more[a.dataset.return] = 1;
    }
    if ('from' in a.dataset) more.from = here;
    a.setAttribute('href', url(file, more));
  }
  for (const form of document.querySelectorAll('[data-route]')) {
    const [hit, yes, no, home] = form.dataset.route.split(' ');
    if (query.has('q')) form.q.value = query.get('q');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = form.q.value.trim();
      location.href = url(!q ? home : q.includes(hit) ? yes : no, q ? { q } : {});
    });
  }

  document.querySelector('.filters [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  /* the row of categories stays at its start, and moves only when the open tile and the edge of the next one do not fit */
  const openTile = document.querySelector('.tiles a[aria-current]');
  if (openTile) {
    const row = openTile.parentElement, tile = openTile.getBoundingClientRect(), seen = row.getBoundingClientRect();
    const end = root.dir === 'rtl' ? seen.right - tile.left : tile.right - seen.left;
    row.scrollLeft = (root.dir === 'rtl' ? -1 : 1) * Math.max(0, end + 44 - seen.width);
  }

  /* quantities: cart and order */
  const total = () => {
    let sum = 0;
    const line = (s) => {
      const n = s.dataset.price * s.querySelector('output').textContent, el = s.parentElement.querySelector('[data-line]');
      if (el) { el.dataset.money = n; drawMoney(el); el.hidden = !s.dataset.price; }
      return n;
    };
    for (const s of document.querySelectorAll('.stepper[data-price]')) sum += line(s);
    document.querySelectorAll('[data-sum]').forEach((el) => { el.dataset.money = sum; drawMoney(el); });
    const final = document.querySelector('[data-final]');
    if (final) final.value = Math.max(0, sum - discount).toLocaleString('en-US');
    showDiscount();
    showPay();
    const unpriced = [...document.querySelectorAll('[data-price-input]')].some((input) => !input.value.trim());
    document.querySelectorAll('[data-known]').forEach((el) => { el.hidden = unpriced; });
    const keys = [...document.querySelectorAll('[data-items] [data-key]')].map((li) => li.dataset.key);
    document.querySelectorAll('[data-once]').forEach((b) => { b.disabled = keys.includes(b.nextElementSibling.content.firstElementChild.dataset.key); });
    const lines = document.querySelectorAll('.stepper[data-price]').length;
    document.querySelectorAll('[data-needs-items], [data-needs-phone]').forEach((b) => (lines ? b.removeAttribute('aria-disabled') : b.setAttribute('aria-disabled', 'true')));
    const badge = document.querySelector('.count');
    if (badge) badge.textContent = [...document.querySelectorAll('.stepper output')].reduce((n, o) => n + Number(o.textContent), 0);
    if (badge && !document.querySelector('.item')) location.href = url('cart-empty');
  };
  /* the agreed discount stays when the products change */
  let discount = 0;
  const showDiscount = () => {
    const box = document.querySelector('[data-discount]');
    if (!box) return;
    box.hidden = discount <= 0;
    const el = box.querySelector('[data-money]');
    el.dataset.money = discount;
    drawMoney(el);
  };
  /* goods after the discount, plus delivery unless it is a direct sale */
  const amountOf = (el) => Number(el.value.replace(/\D/g, ''));
  const isDirect = () => document.querySelector('[name=kind]:checked')?.value === 'direct';
  const showPay = () => {
    const pay = document.querySelector('[data-pay]');
    if (!pay) return;
    const final = document.querySelector('[data-final]'), input = document.querySelector('[data-fee-input]');
    const sum = Number(document.querySelector('[data-sum]').dataset.money);
    const fee = input ? amountOf(input) : Number(document.querySelector('[data-fee]').dataset.money);
    pay.dataset.money = sum ? (final ? amountOf(final) : sum) + (isDirect() ? 0 : fee) : 0;
    drawMoney(pay);
  };
  document.addEventListener('change', (e) => {
    if (e.target.name !== 'kind') return;
    document.querySelectorAll('[data-delivery]').forEach((el) => { el.hidden = isDirect(); });
    document.querySelectorAll('[data-direct]').forEach((el) => { el.hidden = !isDirect(); });
    showPay();
  });
  const readDiscount = () => {
    const final = document.querySelector('[data-final]'), sum = document.querySelector('[data-sum]');
    discount = final && final.value ? Number(sum.dataset.money) - Number(final.value.replace(/\D/g, '')) : 0;
    showDiscount();
  };
  readDiscount();
  document.addEventListener('input', (e) => {
    if (e.target.matches('[data-price-input]')) {
      const body = e.target.closest('.body');
      body.querySelector('.stepper').dataset.price = e.target.value.replace(/\D/g, '');
      e.target.classList.remove('bad');
      body.querySelector('[data-price-need]').hidden = true;
      total();
    }
    if (e.target.matches('[data-final]')) readDiscount();
    if (e.target.matches('[data-final], [data-fee-input]')) showPay();
    if (e.target.closest('.noprint .qty')) drawLabels();
  });
  const addLine = (template) => {
    const list = document.querySelector('[data-items]'), item = template.content.firstElementChild.cloneNode(true);
    const same = [...list.children].find((li) => li.dataset.key === item.dataset.key);
    if (same) return same.querySelector('[data-step="1"]')?.click();
    list.append(item);
    list.lastElementChild.querySelectorAll('[data-money]').forEach(drawMoney);
    total();
  };
  if (query.has('added') && document.querySelector('[data-scanned]')) addLine(document.querySelector('[data-scanned]'));
  const drawLabels = () => {
    const sheet = document.querySelector('[data-labels]'), first = (drawLabels.first ||= [0, 1, 2, 3, 4, 5].map((i) => sheet.querySelector(`[data-label="${i}"]`)));
    sheet.replaceChildren(...[...document.querySelectorAll('.qty .input')].flatMap((input, i) => (first[i] ? Array.from({ length: Math.min(99, Number(input.value) || 0) }, () => first[i].cloneNode(true)) : [])));
  };
  document.addEventListener('click', (e) => {
    const step = e.target.closest('.stepper button');
    if (step) {
      const box = step.closest('.stepper'), out = box.querySelector('output'), next = Number(out.textContent) + Number(step.dataset.step);
      if (next < 1) { step.closest('.item').remove(); total(); return; }
      out.textContent = next;
      box.classList.toggle('one', next === 1);
      if (box.dataset.max) box.querySelector('[data-step="1"]').disabled = next >= box.dataset.max;
      total();
    }
    const add = e.target.closest('[data-add]');
    if (add && !add.dataset.done) {
      e.preventDefault();
      add.dataset.done = 1;
      add.classList.remove('primary');
      add.querySelector('[data-t]').textContent = text['product.added'];
      const count = document.querySelector('.count');
      if (count) count.textContent = Number(count.textContent) + 1;
    }
    if (e.target.closest('[data-print]')) print();
    if (e.target.closest('[data-remove]')) { e.target.closest('.item').remove(); total(); }
    const pick = e.target.closest('[data-pick]');
    if (pick) addLine(pick.nextElementSibling);
    const soft = e.target.closest('[data-soft] .del, [data-soft] .back');
    if (soft) {
      const row = soft.closest('[data-soft]'), input = row.querySelector('input');
      row.classList.toggle('gone');
      if (input) input.disabled = row.classList.contains('gone');
    }
    const grow = e.target.closest('[data-grow]');
    if (grow) {
      const template = grow.parentElement.previousElementSibling;
      template.previousElementSibling.append(template.content.cloneNode(true));
      template.previousElementSibling.lastElementChild.querySelector('input').focus();
    }
    const saved = e.target.closest('[data-saved]');
    if (saved) saved.querySelector('[data-t]').textContent = text['saved'];
    const unpriced = e.target.closest('[data-needs-items], [data-needs-phone]') && [...document.querySelectorAll('[data-price-input]')].filter((input) => !input.value.trim());
    if (unpriced?.length) {
      e.preventDefault();
      for (const input of unpriced) {
        input.classList.add('bad');
        input.closest('.body').querySelector('[data-price-need]').hidden = false;
      }
      unpriced[0].focus();
      return;
    }
    const confirm = e.target.closest('[data-needs-phone]'), phone = document.querySelector('#tel');
    if (confirm && !phone.value.trim()) {
      e.preventDefault();
      if (here === 'order-link') location.href = url('order-link-phone');
      phone.focus();
    }
  });

  /* settlement: the total follows the selection, and the button moves the selected orders to paid */
  const owed = document.querySelector('[data-owed-list]');
  if (owed?.querySelector('[data-settle]')) {
    const picked = () => [...owed.querySelectorAll('[data-owed]:checked')];
    const sum = () => picked().reduce((n, box) => n + Number(box.dataset.owed), 0);
    const button = owed.querySelector('[data-settle]');
    const show = () => {
      const el = owed.querySelector('[data-owed-sum]');
      el.dataset.money = sum();
      drawMoney(el);
      button.disabled = !picked().length;
    };
    owed.addEventListener('change', show);
    button.addEventListener('click', () => {
      const note = document.querySelector('[data-settled]'), el = note.querySelector('[data-money]');
      el.dataset.money = sum();
      drawMoney(el);
      note.hidden = false;
      picked().forEach((box) => box.closest('.row').remove());
      const left = owed.querySelectorAll('.row').length;
      owed.hidden = !left;
      document.querySelector('[data-owed-none]').hidden = left > 0;
      const chip = document.querySelector('.filters [aria-current] .num');
      if (chip) chip.textContent = left || '';
      show();
      note.scrollIntoView({ block: 'center' });
    });
  }

  /* expenses: the saved one appears first in the list, and the form is ready for the next */
  const paid = document.querySelector('[data-expense]');
  const mark = (input, bad) => {
    input.classList.toggle('bad', bad);
    input.closest('.field').querySelector('[data-need]').hidden = !bad;
  };
  paid?.addEventListener('input', (e) => { if (e.target.matches('.bad')) mark(e.target, false); });
  paid?.addEventListener('submit', (e) => {
    e.preventDefault();
    const [what, sum, day] = paid.querySelectorAll('input'), missing = [what, sum].filter((input) => !input.value.trim());
    [what, sum].forEach((input) => mark(input, missing.includes(input)));
    if (missing.length) return missing[0].focus();
    const row = paid.querySelector('template').content.firstElementChild.cloneNode(true), el = row.querySelector('[data-money]');
    row.querySelector('.name').textContent = what.value;
    el.dataset.money = amountOf(sum);
    drawMoney(el);
    if (day.value !== day.max) row.querySelector('[data-when]').textContent = day.value;
    document.querySelector('[data-expenses]').prepend(row);
    document.querySelector('main .state')?.remove();
    paid.reset();
  });

  /* product page: the chosen color decides which second options are left */
  const form = document.querySelector('[data-stock]');
  if (form) {
    const stock = JSON.parse(form.dataset.stock);
    form.addEventListener('change', () => {
      const add = form.querySelector('[data-add]');
      delete add.dataset.done;
      add.classList.add('primary');
      add.querySelector('[data-t]').textContent = text['product.add'];
      const color = form.querySelector('[name=color]:checked');
      document.querySelector('[data-picture]').src = color.dataset.pic;
      document.querySelector('[data-color-name]').textContent = color.dataset.name;
      for (const size of form.querySelectorAll('[name=size]')) {
        size.disabled = !stock[color.value][size.value];
        if (size.disabled) size.checked = false;
      }
      const left = form.querySelector('[name=size]:checked') || form.querySelector('[name=size]:not(:disabled)');
      if (left) left.checked = true;
    });
  }
})();
