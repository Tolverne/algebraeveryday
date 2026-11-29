export type OfflineStatus='development'|'unavailable'|'preparing'|'ready'|'error';
export function setupOffline(report:(status:OfflineStatus)=>void):void{
  if(import.meta.env.DEV){report('development');return;}
  if(!('serviceWorker' in navigator)){report('unavailable');return;}
  report('preparing');
  void navigator.serviceWorker.register('/sw.js',{scope:'/'}).then(async registration=>{
    // ready means the worker installed its complete precache; first-load claim is asynchronous.
    await navigator.serviceWorker.ready;
    report('ready');
    if(registration.waiting)console.info('Algebra Everyday update available; close all app tabs to activate.');
  }).catch(()=>report('error'));
}
