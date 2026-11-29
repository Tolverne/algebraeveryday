export type OfflineStatus='development'|'unavailable'|'preparing'|'ready'|'error';
export function setupOffline(report:(status:OfflineStatus)=>void):void{
  if(import.meta.env.DEV){report('development');return;}
  if(!('serviceWorker' in navigator)){report('unavailable');return;}
  const sw=navigator.serviceWorker,base=import.meta.env.BASE_URL;
  report(sw.controller?'ready':'preparing');
  void sw.register(base+'sw.js',{scope:base}).then(async registration=>{
    if(registration.active)report('ready');
    const installing=registration.installing;
    if(installing)installing.addEventListener('statechange',()=>{
      if(installing.state==='redundant'&&!registration.active)report('error');
    });
    // Ready means the complete precache has installed. Claim may finish just after activation.
    await sw.ready;
    report('ready');
  }).catch(async()=>{
    // An offline update check can fail while an already installed shell still works.
    if(sw.controller){report('ready');return;}
    try{const existing=await sw.getRegistration(base);report(existing?.active?'ready':'error');}
    catch{report('error');}
  });
}
