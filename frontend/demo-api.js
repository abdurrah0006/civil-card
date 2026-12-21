// API_ORIGIN is injected by the Pages build. Only the public origin belongs here.
(() => {
  const endpoint = "";
  const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  window.demoPreview = !local && !endpoint;
  window.demoOrigin = endpoint || (local ? 'http://localhost:5000' : location.origin + '/civil-card/preview');
  if (local) return;
  document.addEventListener('DOMContentLoaded', () => {
    const note = document.createElement('aside');
    note.setAttribute('role', 'status');
    note.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:12px;max-width:94vw;width:max-content;padding:10px 16px;background:#192421;color:white;font:14px/1.5 system-ui;z-index:2147483646;border-radius:9px;box-shadow:0 6px 28px #0003';
    const text = document.createElement('span');
    const link = document.createElement('a');
    link.href = 'https://abdurrah0006.github.io/#/projects/civil-card';
    link.textContent = 'View case study';
    link.style.cssText = 'color:#c1f0d4;text-decoration:underline;margin-left:12px';
    const close = document.createElement('button');
    close.textContent = '×';
    close.setAttribute('aria-label', 'Dismiss notice');
    close.style.cssText = 'margin-left:10px;cursor:pointer;font:20px system-ui;border:0;color:white;background:transparent';
    close.onclick = () => note.remove();
    note.append(text,link,close);
    document.body.append(note);
    if (!endpoint) {
      text.textContent = 'Frontend preview. The server is offline.';
      document.addEventListener('submit', ev => {ev.preventDefault();ev.stopImmediatePropagation();document.body.append(note)}, true);
      const lock = () => document.querySelectorAll('input[type=password]:not(:disabled)').forEach(i=>{i.disabled=true;i.placeholder='Offline preview'});
      lock();
      new MutationObserver(lock).observe(document.body,{childList:true,subtree:true});
      return;
    }
    async function connect() {
      text.textContent = 'Starting the demo server. This can take about a minute.';
      try {
        const res = await fetch(endpoint + '/api/health', {signal:AbortSignal.timeout(85000),cache:'no-store'});
        if (!res.ok) throw Error('Server unavailable');
        const { storage } = await res.json();
        window.demoStorage = storage;
        window.dispatchEvent(new Event('demo-storage'));
        text.textContent = storage === 'persistent'
          ? 'Demo only. Use fictional data. Records are saved across restarts.'
          : 'Demo only. Use fictional data. Records reset on restart.';
        setTimeout(() => note.remove(), 9000);
      } catch {
        text.textContent = 'The demo server could not start. ';
        const retry = document.createElement('button');
        retry.textContent = 'Try again';
        retry.onclick = () => {retry.remove();connect()};
        text.append(retry);
      }
    }
    connect();
  });
})();
