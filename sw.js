const CACHE_NAME='sunshine-shell-v65';
const APP_FILES=['/','/index.html','/styles.css?v=61','/cloud-app.js','/manifest.webmanifest','/icons/sunshine.svg','/icons/add-task.svg','/icons/add-voice.svg','/icons/notification-badge.svg','/icons/sunshine-mask.png','/icons/sunshine-app-192.png','/icons/sunshine-app-512.png','/icons/sunshine-app-maskable-192.png','/icons/sunshine-app-maskable-512.png','/api/config'];
const SDK_URL='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await Promise.allSettled(APP_FILES.map(async path=>{const response=await fetch(path,{cache:'reload'});if(response.ok)await cache.put(path,response)}));
    try{const response=await fetch(SDK_URL,{mode:'cors',cache:'reload'});if(response.ok)await cache.put(SDK_URL,response)}catch(error){console.warn('Could not cache the online database library.',error)}
    if(!self.registration.active)await self.skipWaiting();
  })());
});

self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
});

self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('sunshine-shell-')&&key!==CACHE_NAME)await caches.delete(key);await self.clients.claim()})()));

self.addEventListener('fetch',event=>{
  const request=event.request;if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin===self.location.origin&&url.pathname==='/api/config'){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response}catch{return await cache.match(request)||Response.error()}})());return;
  }
  if(url.origin===self.location.origin&&request.mode==='navigate'){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);try{const response=await fetch(request);if(response.ok)await cache.put('/index.html',response.clone());return response}catch{return await cache.match(request)||await cache.match('/index.html')||Response.error()}})());return;
  }
  if((url.origin===self.location.origin&&['/','/index.html','/styles.css','/cloud-app.js','/manifest.webmanifest','/icons/sunshine.svg','/icons/add-task.svg','/icons/add-voice.svg','/icons/notification-badge.svg','/icons/sunshine-mask.png','/icons/sunshine-app-192.png','/icons/sunshine-app-512.png'].includes(url.pathname))||url.href===SDK_URL){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);const cached=await cache.match(request)||await cache.match(url.href);if(cached)return cached;try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response}catch{return Response.error()}})());
  }
});

self.addEventListener('push',event=>{
  event.waitUntil((async()=>{
    let payload={};
    try{payload=event.data?event.data.json():{}}catch{payload={body:event.data?.text()||''}}
    const title=typeof payload.title==='string'&&payload.title.trim()?payload.title:'Sunshine';
    const options={
      body:typeof payload.body==='string'?payload.body:'',
      icon:'/icons/sunshine-app-192.png',
      badge:'/icons/sunshine-mask.png',
      actions:[{action:'snooze',title:'Snooze'},{action:'complete',title:'Mark complete'}],
      tag:typeof payload.tag==='string'?payload.tag:undefined,
      renotify:false,
      data:{url:typeof payload.url==='string'?payload.url:'/',taskId:payload.taskId||payload.task_id||null,taskIds:Array.isArray(payload.taskIds)?payload.taskIds:[],userId:payload.userId||payload.user_id||null}
    };
    await self.registration.showNotification(title,options);
  })());
});

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const data=event.notification.data||{},targetUrl=new URL(data.url||'/',self.location.origin);
    const taskIds=Array.isArray(data.taskIds)&&data.taskIds.length?data.taskIds:(data.taskId?[data.taskId]:[]);
    if(taskIds.length&&['complete','snooze'].includes(event.action)){targetUrl.searchParams.set('notificationAction',event.action);targetUrl.searchParams.delete('taskId');taskIds.forEach(id=>targetUrl.searchParams.append('taskIds',id));if(data.userId)targetUrl.searchParams.set('userId',data.userId)}
    const target=targetUrl.href;
    if(taskIds.length&&['snooze','complete'].includes(event.action)){
      try{const opened=await self.clients.openWindow(target);if(opened){await opened.focus();return}}catch(error){console.warn('Could not launch Sunshine directly from the reminder action.',error)}
    }
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const appClient=windows.find(client=>{try{return new URL(client.url).origin===self.location.origin}catch{return false}});
    if(appClient){try{const focused=appClient.url===target?appClient:await appClient.navigate(target);if(focused){await focused.focus();return}}catch(error){console.warn('Could not navigate the open Sunshine window; opening a new one.',error)}try{await appClient.focus()}catch{}}
    const opened=await self.clients.openWindow(target);if(opened)await opened.focus();
  })());
});
