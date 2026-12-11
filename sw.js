/* HelpEstudo · service worker: deixa o app abrir sem internet.
   Coloque este arquivo na MESMA pasta do index.html (site em https). */
const VERSAO = "helpestudo-3.3";
const NUCLEO = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];

self.addEventListener("install", (e)=>{
  e.waitUntil((async()=>{
    const c = await caches.open(VERSAO);
    /* guarda o que existir; um arquivo ausente não impede a instalação */
    await Promise.all(NUCLEO.map(async (u)=>{
      try{ const r = await fetch(u, { cache:"reload" }); if(r && r.ok) await c.put(u, r); }catch(err){}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e)=>{
  e.waitUntil((async()=>{
    const nomes = await caches.keys();
    await Promise.all(nomes.filter(n=>n.startsWith("helpestudo-") && n !== VERSAO).map(n=>caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e)=>{
  const req = e.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);
  /* Supabase, YouTube, miniaturas etc. seguem direto pela rede (sem internet, só eles ficam indisponíveis) */
  if(url.origin !== self.location.origin) return;

  /* abrir o app: tenta a rede (versão mais nova); sem internet ou lenta, abre a cópia guardada */
  if(req.mode === "navigate"){
    e.respondWith((async()=>{
      const c = await caches.open(VERSAO);
      const rede = fetch(req).then((r)=>{
        if(r && r.ok){ c.put("./index.html", r.clone()); c.put(req.url.split("#")[0], r.clone()); }
        return r;
      });
      const guardada = (await c.match(req.url.split("#")[0])) || (await c.match("./index.html")) || (await c.match("./"));
      if(!guardada) return rede;                         // primeira visita: só rede
      try{
        return await Promise.race([rede, new Promise((_, rej)=>setTimeout(rej, 4000))]);
      }catch(err){
        rede.catch(()=>{});
        return guardada;
      }
    })());
    return;
  }

  /* ícones e manifesto: usa a cópia guardada e atualiza por baixo */
  e.respondWith((async()=>{
    const c = await caches.open(VERSAO);
    const hit = await c.match(req, { ignoreSearch:true });
    const rede = fetch(req).then((r)=>{ if(r && r.ok) c.put(req, r.clone()); return r; }).catch(()=>null);
    return hit || (await rede) || Response.error();
  })());
});
