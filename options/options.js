(async function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const t = I18N.t;
  let settings = await DT.loadSettings();
  I18N.setLang(settings.language);
  I18N.apply();
  I18N.bindSelect($('language'));

  function renderSites() {
    const tbody = $('sites');
    tbody.textContent = '';
    const keys = Object.keys(settings.sites).sort();
    $('empty').hidden = keys.length > 0;
    for (const key of keys) {
      const tr = document.createElement('tr');

      const name = document.createElement('td');
      name.textContent = key === 'file' ? t('localFilesRule') : key;

      const stateCell = document.createElement('td');
      const select = document.createElement('select');
      for (const [v, label] of [['on', t('alwaysDark')], ['off', t('neverDark')]]) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = label;
        select.appendChild(o);
      }
      select.value = settings.sites[key] ? 'on' : 'off';
      select.addEventListener('change', () => save(DT.sitesWith(settings, key, select.value)));
      stateCell.appendChild(select);

      const delCell = document.createElement('td');
      const del = document.createElement('button');
      del.className = 'del';
      del.type = 'button';
      del.title = t('deleteRule');
      del.setAttribute('aria-label', t('deleteRuleFor', { host: key }));
      del.textContent = '×';
      del.addEventListener('click', () => save(DT.sitesWith(settings, key, 'default')));
      delCell.appendChild(del);

      tr.append(name, stateCell, delCell);
      tbody.appendChild(tr);
    }
  }

  function renderExclusions() {
    const tbody = $('exclList');
    tbody.textContent = '';
    const hosts = Object.keys(settings.exclusions || {}).sort();
    let count = 0;
    for (const host of hosts) {
      for (const sel of DT.exclusionsFor(settings, host)) {
        count++;
        const tr = document.createElement('tr');
        const h = document.createElement('td');
        h.textContent = host;
        const c = document.createElement('td');
        const code = document.createElement('code');
        code.textContent = sel;
        c.appendChild(code);
        const d = document.createElement('td');
        const del = document.createElement('button');
        del.className = 'del';
        del.type = 'button';
        del.title = t('deleteExclusion');
        del.setAttribute('aria-label', t('deleteExclusion') + ': ' + sel);
        del.textContent = '×';
        del.addEventListener('click', () => chrome.storage.local.set({ exclusions: DT.exclusionsWith(settings, host, sel, false) }));
        d.appendChild(del);
        tr.append(h, c, d);
        tbody.appendChild(tr);
      }
    }
    $('exclEmpty').hidden = count > 0;
  }

  function render() {
    if (I18N.lang !== I18N.setLang(settings.language)) {
      I18N.apply();
      $('language').value = I18N.lang;
    }
    $('global').checked = !!settings.enabled;
    SettingsForm.fill(settings);
    $('times').hidden = settings.schedule !== 'time';
    renderSites();
    renderExclusions();
  }

  function save(sites) {
    return chrome.storage.local.set({ sites });
  }

  $('global').addEventListener('change', (e) => chrome.storage.local.set({ enabled: e.target.checked }));

  $('addForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = $('addHost').value;
    let host = /^file:/i.test(raw.trim()) ? 'file' : DT.normalizeHost(raw);
    // Internationalised domains (пример.рф): pages report them in punycode (xn--…).
    if (host !== 'file' && /[^\x00-\x7f]/.test(host)) {
      try { host = DT.normalizeHost(new URL('http://' + host).hostname); } catch (err) { host = ''; }
    }
    if (!host || !/^[a-z0-9.-]+$|^file$/i.test(host)) {
      $('addHost').setCustomValidity(t('enterDomain'));
      $('addHost').reportValidity();
      return;
    }
    save(DT.sitesWith(settings, host, $('addState').value));
    $('addHost').value = '';
  });
  $('addHost').addEventListener('input', () => $('addHost').setCustomValidity(''));

  $('clearCache').addEventListener('click', async () => {
    await chrome.storage.local.remove('nativeDark');
    $('clearCache').textContent = t('done');
    setTimeout(() => { $('clearCache').textContent = t('clearCache'); }, 1500);
  });

  $('reset').addEventListener('click', async () => {
    if (!confirm(t('resetConfirm'))) return;
    const defaults = Object.assign({}, DT.DEFAULTS);
    delete defaults.sites;
    delete defaults.language; // the chosen interface language stays
    delete defaults.exclusions; // and so do the elements left as on the site
    await chrome.storage.local.set(defaults);
  });

  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== 'local') return;
    settings = await DT.loadSettings();
    render();
  });

  SettingsForm.bind();
  render();
})();
