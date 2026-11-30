import {test,expect} from '@playwright/test';
const base='/algebraeveryday/',origin='http://127.0.0.1:4175';
test('static project routes and navigation, direct reload and exact mathematics',async({page})=>{
 const escaped:string[]=[],errors:string[]=[];
 page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+base))escaped.push(r.url());});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await expect(page.getByTestId('question')).toBeVisible();
 await page.getByRole('link',{name:'Recognition lab'}).click();
 await expect(page).toHaveURL(origin+base+'recognition-lab/');
 await expect(page.getByRole('heading',{name:'Recognition laboratory'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('heading',{name:'6 · Mathematics inspector (M2.1b)'})).toBeVisible();
 await page.getByRole('textbox',{name:'Mathematical input'}).fill('3x=22');
 await expect(page.getByTestId('linear-analysis')).toContainText('x = 22/3');
 await page.getByRole('link',{name:'Teacher'}).click();await expect(page).toHaveURL(origin+base+'teacher/');
 await expect(page.getByRole('heading',{name:'Teacher workspace'})).toBeVisible();
 await page.getByRole('link',{name:'Student',exact:true}).click();await expect(page.getByTestId('question')).toBeVisible();
 await page.goto(base+'apps/recognition-lab/index.html');await expect(page.getByRole('heading',{name:'Recognition laboratory'})).toBeVisible();
 await page.goto(base+'apps/teacher/index.html');await expect(page.getByRole('heading',{name:'Teacher workspace'})).toBeVisible();
 await page.getByRole('link',{name:'Recognition lab'}).click();await expect(page.getByRole('heading',{name:'Recognition laboratory'})).toBeVisible();
 expect(escaped).toEqual([]);expect(errors).toEqual([]);
});
test('manifest and icons resolve inside project, worker scope and static cache isolation',async({page,context,request})=>{
 await page.goto(base);await expect(page.getByTestId('offline-status')).toHaveText('Offline ready');
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const manifestHref=await page.locator('link[rel=manifest]').evaluate((el:HTMLLinkElement)=>el.href);
 expect(manifestHref).toBe(origin+base+'manifest.webmanifest');
 const manifest=await (await request.get(manifestHref)).json();
 expect(new URL(manifest.start_url,manifestHref).pathname).toBe(base);
 expect(new URL(manifest.scope,manifestHref).pathname).toBe(base);
 expect(manifest.id).toBeUndefined(); // default PWA identity is the resolved start_url
 for(const icon of manifest.icons){
   const url=new URL(icon.src,manifestHref);expect(url.pathname.startsWith(base)).toBe(true);
   const response=await request.get(url.href);expect(response.ok()).toBe(true);expect(response.headers()['content-type']).toContain('image/png');
 }
 expect(await page.locator('link[rel=apple-touch-icon]').evaluate((el:HTMLLinkElement)=>el.href)).toBe(origin+base+'icon-192.png');
 const worker=await page.evaluate(async()=>{
   const r=await navigator.serviceWorker.ready;
   const names=await caches.keys();
   const keys=(await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(r=>r.url)))).flat();
   return {scope:r.scope,script:navigator.serviceWorker.controller?.scriptURL,keys};
 });
 expect(worker.scope).toBe(origin+base);expect(worker.script).toBe(origin+base+'sw.js');
 expect(worker.keys).toContain(origin+base);expect(worker.keys).toContain(manifestHref);
 expect(worker.keys.every(url=>url.startsWith(origin+base))).toBe(true);
 expect(worker.keys.some(url=>url.endsWith('/recognition-lab/index.html'))).toBe(false);
 // Scope does not imply origin isolation. The simulated sibling URL must not be served a fallback.
 expect((await request.get(origin+'/')).status()).toBe(404);
 expect((await request.get(origin+base+'missing-file')).status()).toBe(404);
 const other=await context.newPage();await other.goto(origin+'/');
 expect(await other.evaluate(()=>navigator.serviceWorker.controller)).toBe(null);
});
test('hosted student ink remains available on offline reload and edits stay local',async({page,context})=>{
 const outside:string[]=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+base))outside.push(r.url());});
 await page.goto(base);await expect(page.getByTestId('offline-status')).toHaveText('Offline ready');
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const surface=page.getByTestId('ink-surface').first();await surface.scrollIntoViewIfNeeded();
 async function draw(){const b=await surface.boundingBox();if(!b)throw new Error('Missing ink surface');await page.mouse.move(b.x+30,b.y+25);await page.mouse.down();await page.mouse.move(b.x+100,b.y+65,{steps:5});await page.mouse.up();await expect(page.getByTestId('save-status')).toHaveText('Saved on this device');}
 await draw();await expect(surface.locator('[data-stroke-id]')).toHaveCount(1);
 await context.setOffline(true);await page.reload();
 await expect(surface.locator('[data-stroke-id]')).toHaveCount(1);await expect(page.getByTestId('offline-status')).toHaveText('Offline ready');
 await draw();await page.reload();await expect(surface.locator('[data-stroke-id]')).toHaveCount(2);
 expect(outside).toEqual([]);
});

test('hosted transformation lab analyzes local error and recovery',async({page})=>{
 await page.goto(base+'recognition-lab/');
 await page.getByRole('combobox',{name:'Transformation example'}).selectOption('1');
 await expect(page.getByTestId('transition-1')).toContainText('wrong-inverse-additive');
 await expect(page.getByTestId('transition-2')).toContainText('Valid local step');
 await expect(page.getByTestId('transition-2')).toContainText('Original question: not-equivalent');
});

test('hosted marking lab scores ECF and pending clarification',async({page})=>{
 await page.goto(base+'recognition-lab/');
 await page.getByRole('combobox',{name:'Marking example'}).selectOption('1');
 await expect(page.getByTestId('marking-score')).toHaveText('1 / 3');
 await expect(page.getByTestId('criterion-M2')).toContainText('ECF');
 await page.getByRole('combobox',{name:'Marking example'}).selectOption('8');
 await expect(page.getByTestId('marking-score')).toHaveText('Pending / ungraded');
});
