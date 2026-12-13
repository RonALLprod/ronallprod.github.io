/* RONALL PROD · avisos de beats nuevos (sin caché de páginas: solo notificaciones) */
const CACHE = 'ron-known', KEY = '/__known';
const load = async () => { try { const r = await (await caches.open(CACHE)).match(KEY); return r ? new Set(await r.json()) : null; } catch (e) { return null; } };
const save = async ids => { try { await (await caches.open(CACHE)).put(KEY, new Response(JSON.stringify([...ids]))); } catch (e) {} };

async function check() {
  try {
    const r = await fetch('data/beats.public.json', { cache: 'no-cache' }); if (!r.ok) return;
    const all = ((await r.json()).beats || []).filter(b => b.active !== false);
    const known = await load();
    await save(new Set(all.map(b => b.id)));
    if (!known) return;
    for (const b of all.filter(b => !known.has(b.id)))
      await self.registration.showNotification('Nuevo beat · RONALL PROD', {
        body: `${b.name}${b.type ? ' · ' + b.type : ''} — ya disponible`, icon: b.thumb, badge: 'favicon.png', tag: 'ron-' + b.id, data: { url: 'beats/' + (b.slug || b.id) + '/' }
      });
  } catch (e) {}
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data && e.data.type === 'known' && Array.isArray(e.data.ids)) e.waitUntil(save(new Set(e.data.ids))); });
self.addEventListener('periodicsync', e => { if (e.tag === 'ron-beats') e.waitUntil(check()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) { c.navigate && c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
