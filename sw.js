"use strict";
const CACHE="pit-wall-assets-1", ASSETS=["./","./index.html","./style.css","./data.js","./app.js","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png"];
const urls=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("pit-wall-assets-")&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET"||!urls.has(r.url))return;
 e.respondWith(fetch(r).catch(async()=>{const c=await caches.open(CACHE);return await c.match(r)|| (r.mode==="navigate"?await c.match("./index.html"):undefined)||Response.error();}));
});