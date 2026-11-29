import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {syntheticCase} from '../../packages/recognition/src/templates.ts';
test('lab displays ink, switches adapter, replays and compares synthetic rows',async({page})=>{
 await page.goto('/recognition-lab');await expect(page.getByRole('heading',{name:'Recognition laboratory'})).toBeVisible();
 await expect(page.getByTestId('prediction')).toContainText('2x=4');
 await page.getByRole('combobox',{name:'Recognition adapter'}).selectOption('ordered');
 await expect(page.getByTestId('prediction')).toContainText('2x=4');
 await page.getByRole('button',{name:'Replay strokes'}).click();await page.getByRole('button',{name:'Pause'}).click();await page.getByRole('button',{name:'Show all'}).click();
 await page.getByRole('button',{name:'Run benchmark'}).click();await expect(page.getByTestId('benchmark')).toContainText('Exact row accuracy');await expect(page.getByTestId('benchmark')).toContainText('24');
});
test('local sample labels and independent stroke grouping survive dataset export; no external requests',async({page})=>{
 const external:string[]=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:4174/'))external.push(r.url());});
 await page.goto('/recognition-lab');const c=syntheticCase('3x=22',1);
 await page.locator('input[type=file]').setInputFiles({name:'ink.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'algebra-everyday-ink-sample',version:1,status:'unmarked',question:{solution:99},rows:[c.row]}))});
 await expect(page.getByRole('status')).toContainText('1 rows imported');
 await expect(page.getByRole('textbox',{name:'Row transcription'})).toHaveValue('');
 await page.getByRole('textbox',{name:'Row transcription'}).fill('3x=22');
 await page.getByRole('checkbox',{name:'Stroke 1',exact:true}).check();
 await page.getByRole('textbox',{name:'Symbol label'}).fill('3');
 await page.getByRole('button',{name:'Add symbol label'}).click();
 await page.getByRole('button',{name:'Run benchmark'}).click();await expect(page.getByTestId('benchmark')).toContainText('Labelled rows');
 const [d]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export labelled dataset'}).click()]);
 const path=await d.path();if(!path)throw new Error('No dataset');
 const result=JSON.parse(await readFile(path,'utf8'));expect(result.format).toBe('algebra-everyday-recognition-dataset');expect(result.cases).toHaveLength(1);expect(result.cases[0].truth).toBe('3x=22');expect(result.cases[0].symbols[0].label).toBe('3');expect(result.cases[0].question).toBeUndefined();expect(external).toEqual([]);
 await page.locator('input[type=file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await expect(page.getByRole('status')).toContainText('Invalid sample');
});
