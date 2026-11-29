import {test,expect,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
async function draw(page:Page){
  const surface=page.getByTestId('ink-surface').first();await surface.scrollIntoViewIfNeeded();
  const b=await surface.boundingBox();if(!b)throw new Error('No canvas');
  await page.mouse.move(b.x+35,b.y+25);await page.mouse.down();await page.mouse.move(b.x+105,b.y+60,{steps:6});await page.mouse.up();
}
const saved=async(page:Page)=>expect(page.getByTestId('save-status')).toHaveText('Saved on this device');
const strokes=(page:Page)=>page.getByTestId('ink-surface').locator('[data-stroke-id]');
async function exportBackup(page:Page):Promise<Buffer>{
  await page.getByText('Local data & backup',{exact:true}).click();
  const [d]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export backup'}).click()]);
  const path=await d.path();if(!path)throw new Error('Download missing');return readFile(path);
}
async function setBackup(page:Page,buffer:Buffer){
  await page.locator('input[type=file]').setInputFiles({name:'test.aebackup',mimeType:'application/json',buffer});
}
test('reload and reopen recover navigation, stable ink and undo history',async({page,context})=>{
  await page.goto('/');await draw(page);await saved(page);const id=await strokes(page).first().getAttribute('data-stroke-id');
  await page.getByRole('button',{name:'Add working line'}).click();await saved(page);await page.getByRole('button',{name:'Next question'}).click();await saved(page);
  const question=await page.getByTestId('question').innerText();
  await page.reload();await expect(page.getByTestId('question')).toHaveText(question);
  await page.getByRole('button',{name:'Previous'}).click();await saved(page);
  await expect(strokes(page)).toHaveCount(1);await expect(strokes(page).first()).toHaveAttribute('data-stroke-id',id!);
  await expect(page.getByTestId('ink-row')).toHaveCount(2);await page.getByRole('button',{name:'Undo'}).click();await saved(page);await expect(page.getByTestId('ink-row')).toHaveCount(1);
  await page.close();const reopened=await context.newPage();await reopened.goto('/');await expect(strokes(reopened)).toHaveCount(1);await expect(reopened.getByTestId('ink-row')).toHaveCount(1);
});
test('backup export, restore confirmation, invalid file and cancellation preserve existing work',async({page})=>{
  await page.goto('/');await draw(page);await saved(page);const buffer=await exportBackup(page);const b=JSON.parse(buffer.toString());expect(b.format).toBe('algebra-everyday-backup');
  await page.getByRole('button',{name:'Clear line 1'}).click();await saved(page);await expect(strokes(page)).toHaveCount(0);
  page.once('dialog',d=>d.dismiss());await setBackup(page,buffer);await expect(strokes(page)).toHaveCount(0);
  await setBackup(page,Buffer.from('{"format":"invalid"}'));await expect(page.getByRole('status')).toContainText('Invalid backup');await expect(strokes(page)).toHaveCount(0);
  page.once('dialog',d=>d.accept());await setBackup(page,buffer);await expect(page.getByRole('status')).toContainText('Backup restored');await expect(strokes(page)).toHaveCount(1);
  await page.reload();await expect(strokes(page)).toHaveCount(1);
});
test('offline reload and edit after complete production precache; no external requests',async({page,context})=>{
  const external:string[]=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:4174/'))external.push(r.url());});
  await page.goto('/');await draw(page);await saved(page);
  await expect(page.getByTestId('offline-status')).toHaveText('Offline ready');await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();await expect(strokes(page)).toHaveCount(1);await expect(page.getByTestId('offline-status')).toHaveText('Offline ready');await draw(page);await saved(page);
  await page.reload();await expect(strokes(page)).toHaveCount(2);expect(external).toEqual([]);
});
test('stale tab does not overwrite another tab; unsaved stroke still visible',async({page,context})=>{
  await page.goto('/');await draw(page);await saved(page);
  const other=await context.newPage();await other.goto('/');await expect(strokes(other)).toHaveCount(1);
  await draw(page);await saved(page);await draw(other);
  await expect(other.getByTestId('save-status')).toContainText('Another tab');await expect(strokes(other)).toHaveCount(2);
  await page.reload();await expect(strokes(page)).toHaveCount(2);
  const first=await strokes(page).nth(1).getAttribute('data-stroke-id'),second=await strokes(other).nth(1).getAttribute('data-stroke-id');expect(first).not.toBe(second);
  const buffer=await exportBackup(other);expect(JSON.parse(buffer.toString()).draft.sessions['mixed:0'].workspace.rows[0].strokes[1].id).toBe(second);
});
test('aborted IndexedDB write preserves previously committed data and retry saves visible ink',async({page})=>{
  await page.goto('/');await draw(page);await saved(page);
  await page.evaluate(()=>{
    const proto=IDBObjectStore.prototype,original=proto.put;
    proto.put=function(...args:Parameters<IDBObjectStore['put']>){const request=original.apply(this,args);if(this.name==='drafts'){this.transaction.abort();proto.put=original;}return request;};
  });
  await draw(page);await expect(page.getByTestId('save-status')).toContainText('Not saved');await expect(strokes(page)).toHaveCount(2);
  const count=await page.evaluate(()=>new Promise<number>((resolve,reject)=>{
    const r=indexedDB.open('algebra-everyday',2);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result;const t=db.transaction('drafts','readonly'),g=t.objectStore('drafts').get('current');g.onsuccess=()=>resolve(g.result.draft.sessions['mixed:0'].workspace.rows[0].strokes.length);t.oncomplete=()=>db.close();};
  }));expect(count).toBe(1);
  await page.getByRole('button',{name:'Retry save'}).click();await saved(page);await page.reload();await expect(strokes(page)).toHaveCount(2);
});
test('v1 database upgrade adds separate stores without deleting drafts',async({page})=>{
  // Establish origin without booting the student app.
  await page.goto('/apps/teacher/index.html');
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
    const r=indexedDB.open('algebra-everyday',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('drafts');
    r.onerror=()=>reject(r.error);
    r.onsuccess=()=>{const db=r.result,t=db.transaction('drafts','readwrite');t.objectStore('drafts').put({revision:1,savedAt:'2026-11-29T00:00:00.000Z',draft:{version:1,seed:20261129,mode:'mixed',index:0,tool:'pen',sessions:{'mixed:0':{elapsedMs:10,workspace:{clock:0,past:[],future:[],rows:[{id:'old-row',revision:0,width:800,height:150,strokes:[]}]}}}}},'current');t.oncomplete=()=>{db.close();resolve();};t.onabort=()=>reject(t.error);};
  }));
  await page.goto('/');await expect(page.getByTestId('ink-row')).toHaveAttribute('data-row-id','old-row');
  const stores=await page.evaluate(()=>new Promise<string[]>((resolve,reject)=>{const r=indexedDB.open('algebra-everyday',2);r.onerror=()=>reject(r.error);r.onsuccess=()=>{resolve(Array.from(r.result.objectStoreNames));r.result.close();};}));
  expect(stores).toEqual(['drafts','history','portfolio']);
});
