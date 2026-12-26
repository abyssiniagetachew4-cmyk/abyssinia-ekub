// Network only. Never cache a member's documents or replay a payment.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate" ||
      new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
    <html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Abyssinia Ekub</title>
    <body style="background:#065847;color:white;font:18px system-ui;padding:10vw">
    <h1 style="color:#ffd27a">Abyssinia Ekub</h1>
    <p>You’re offline. Reconnect and reload to see your Ekubs.</p>
    <p lang="am">የኢንተርኔት ግንኙነት የለም። እቁቦችዎን ለማየት እንደገና ይገናኙና ገጹን ያድሱ።</p>
    <a style="color:white" href="">Retry · <span lang="am">እንደገና ሞክር</span></a></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html;charset=utf-8", "Cache-Control": "no-store" } }
  )));
});