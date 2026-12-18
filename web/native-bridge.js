(function () {
  'use strict';
  let tries = 0;
  const boot = setInterval(function () {
    tries++;
    const C = window.Capacitor;
    if (C && C.isNativePlatform && C.isNativePlatform()) { clearInterval(boot); init(C); }
    else if (tries > 60) { clearInterval(boot); }
  }, 50);

  function init(C) {
    const P = C.Plugins || {};
    const LN = P.LocalNotifications, H = P.Haptics, CL = P.Clipboard,
          FS = P.Filesystem, SH = P.Share, APP = P.App, SB = P.StatusBar;
    const say = (m, i) => { try { toast(m, { icon: i || '🔋' }); } catch (e) {} };
    const tr = k => { try { return t(k); } catch (e) { return k; } };
    const CH = 'battery';

    const mic = document.getElementById('btnMic'); if (mic) mic.style.display = 'none';
    const ins = document.getElementById('btnInstall'); if (ins) ins.style.display = 'none';

    const BG = { dark: '#0f172a', light: '#faf7f2', quiet: '#1c1f26' };
    async function statusbar() {
      if (!SB) return;
      const th = document.documentElement.dataset.theme || 'dark';
      try {
        await SB.setOverlaysWebView({ overlay: false });
        await SB.setBackgroundColor({ color: BG[th] || BG.dark });
        await SB.setStyle({ style: th === 'light' ? 'LIGHT' : 'DARK' });
      } catch (e) {}
    }
    statusbar();
    new MutationObserver(statusbar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    window.buzz = function (p) {
      if (!H) return;
      try { Array.isArray(p) ? H.notification({ type: 'SUCCESS' }) : H.impact({ style: 'LIGHT' }); } catch (e) {}
    };

    const origCopy = window.copyText;
    window.copyText = async function (text) {
      try { await CL.write({ string: String(text) }); say(tr('toast.copied'), '📋'); return true; }
      catch (e) { return origCopy ? origCopy(text) : false; }
    };

    async function channel() {
      if (!LN) return;
      try {
        await LN.createChannel({ id: CH, name: 'Социальная батарейка', description: 'Напоминания о заряде', importance: 4, vibration: true, visibility: 1 });
      } catch (e) {}
    }
    let nid = 9000;
    window.notify = async function (title, body) {
      const isTest = title === tr('notif.test');
      if (document.visibilityState === 'visible' && !isTest) { say(title + ' — ' + body, '🔔'); return; }
      say(title + ' — ' + body, '🔔');
      if (!LN) return;
      try {
        await channel();
        await LN.schedule({ notifications: [{ id: nid++, title, body, channelId: CH, autoNotify: true, schedule: { at: new Date(Date.now() + 400), allowWhileIdle: true } }] });
      } catch (e) {}
    };
    window.askNotif = async function () {
      if (!LN) return;
      try { await LN.requestPermissions(); } catch (e) {}
      window.notifStatus();
    };
    window.notifStatus = async function () {
      const el = document.getElementById('notifStatus');
      if (!el || !LN) return;
      let p = 'default';
      try { p = (await LN.checkPermissions()).display; } catch (e) {}
      el.className = 'status-pill ' + (p === 'granted' ? 'ok' : p === 'denied' ? 'warn' : 'off');
      el.textContent = tr(p === 'granted' ? 'notif.ok' : p === 'denied' ? 'notif.denied' : 'notif.none');
    };
    window.notifStatus();

    let syncTimer = null;
    const scheduleSync = () => { clearTimeout(syncTimer); syncTimer = setTimeout(syncNative, 400); };
    async function syncNative() {
      if (!LN) return;
      let s = {}, db = [];
      try { s = JSON.parse(localStorage.getItem('socialBattery.settings') || '{}'); } catch (e) {}
      try { db = JSON.parse(localStorage.getItem('socialBattery.debts') || '[]'); } catch (e) {}
      const list = [];
      const daily = (id, hm, title, body) => {
        const parts = String(hm || '20:00').split(':');
        list.push({ id, title, body, channelId: CH, schedule: { on: { hour: +parts[0] || 20, minute: +parts[1] || 0 }, allowWhileIdle: true } });
      };
      if (s.reminders && s.reminders.enabled) daily(1001, s.reminders.time, tr('notif.title'), tr('notif.body'));
      if (s.evening && s.evening.enabled) daily(1002, s.evening.time, tr('notif.eve'), tr('notif.eveBody'));
      db.filter(d => !d.done && d.dueAt > Date.now()).slice(0, 20).forEach((d, i) => {
        list.push({ id: 2000 + i, title: tr('notif.debt'), body: tr('notif.debtBody').replace('{n}', d.name), channelId: CH, schedule: { at: new Date(d.dueAt), allowWhileIdle: true } });
      });
      try {
        await channel();
        const pending = await LN.getPending();
        const ids = pending.notifications.filter(n => n.id >= 1000 && n.id < 3000).map(n => ({ id: n.id }));
        if (ids.length) await LN.cancel({ notifications: ids });
        if (list.length) await LN.schedule({ notifications: list });
      } catch (e) {}
    }

    async function pauseNotif(v) {
      if (!LN) return;
      try {
        await channel();
        await LN.cancel({ notifications: [{ id: 1500 }] });
        if (v && v.endsAt > Date.now()) {
          await LN.schedule({ notifications: [{ id: 1500, title: tr('notif.pause'), body: tr('notif.pauseBody'), channelId: CH, schedule: { at: new Date(v.endsAt), allowWhileIdle: true } }] });
        }
      } catch (e) {}
    }

    const origSave = window.save, origDel = window.del;
    window.save = function (k, v) {
      origSave(k, v);
      if (k === 'socialBattery.pause') pauseNotif(v);
      if (k === 'socialBattery.settings' || k === 'socialBattery.debts') scheduleSync();
    };
    window.del = function (k) {
      origDel(k);
      if (k === 'socialBattery.pause') pauseNotif(null);
      if (k === 'socialBattery.settings' || k === 'socialBattery.debts') scheduleSync();
    };

    if (LN && LN.addListener) {
      LN.addListener('localNotificationActionPerformed', ev => {
        const id = ev.notification && ev.notification.id;
        try {
          if (id === 1002) openEvening();
          else if (id === 1001 || id === 1500) switchTab('battery');
          else if (id >= 2000 && id < 3000) switchTab('care');
        } catch (e) {}
      });
    }

    if (APP && APP.addListener) {
      APP.addListener('backButton', () => {
        const q = s => document.querySelector(s);
        if (q('#mroot.open')) { closeModal(); return; }
        if (q('#lock.open') || q('#onboard.open') || q('#shared.open')) { APP.minimizeApp(); return; }
        const a = q('.nb.active');
        if (a && a.dataset.tab !== 'battery') { switchTab('battery'); return; }
        APP.minimizeApp();
      });
    }

    document.addEventListener('click', async e => {
      const a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
      if (!a) return;
      e.preventDefault(); e.stopPropagation();
      const name = a.getAttribute('download') || 'battery-file';
      try {
        const blob = await (await fetch(a.href)).blob();
        const b64 = await new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result).split(',')[1]);
          r.onerror = rej;
          r.readAsDataURL(blob);
        });
        const file = await FS.writeFile({ path: name, data: b64, directory: 'CACHE' });
        await SH.share({ title: name, files: [file.uri], dialogTitle: name });
      } catch (err) { say('Не удалось сохранить файл 😔', '⚠️'); }
    }, true);

    if (window.SB_PUBLIC_URL) {
      window.shareLink = function () {
        let s = {}; try { s = JSON.parse(localStorage.getItem('socialBattery.settings') || '{}'); } catch (e) {}
        const payload = { n: s.name || '', l: level, t: s.targetLevel || 70, d: Date.now() };
        const b = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
        return window.SB_PUBLIC_URL.replace(/\/$/, '') + '/#sb=' + encodeURIComponent(b);
      };
    }

    window.openPip = function () { try { openMiniFallback(); } catch (e) {} };

    syncNative();
    console.log('[native-bridge] aktiven');
  }
})();
