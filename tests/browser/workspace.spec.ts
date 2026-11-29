import {test,expect,type Page} from '@playwright/test';
async function draw(page:Page,line=0){
  const surface=page.getByTestId('ink-surface').nth(line);await surface.scrollIntoViewIfNeeded();const box=await surface.boundingBox();if(!box)throw new Error('Missing surface');
  await page.mouse.move(box.x+30,box.y+25);await page.mouse.down();await page.mouse.move(box.x+100,box.y+65,{steps:10});await page.mouse.up();
}
test('draw, add, reorder, resize, erase, undo and redo',async({page})=>{
  await page.goto('/');const rows=page.getByTestId('ink-row');await expect(rows).toHaveCount(1);
  await draw(page);await expect(rows.first().locator('[data-stroke-id]')).toHaveCount(1);
  await page.getByRole('button',{name:'Add working line'}).click();await expect(rows).toHaveCount(2);
  const id=await rows.first().getAttribute('data-row-id');await page.getByRole('button',{name:'Move line 1 down'}).click();
  await expect(rows.nth(1)).toHaveAttribute('data-row-id',id!);
  const path=await rows.nth(1).locator('[data-stroke-id]').getAttribute('d');
  await page.getByRole('button',{name:'Enlarge line 2'}).click();await expect(rows.nth(1).locator('svg')).toHaveAttribute('viewBox','0 0 800 250');
  await expect(rows.nth(1).locator('[data-stroke-id]')).toHaveAttribute('d',path!);
  await page.getByRole('button',{name:'Clear line 2'}).click();await expect(rows.nth(1).locator('[data-stroke-id]')).toHaveCount(0);
  await page.getByRole('button',{name:'Undo'}).click();await expect(rows.nth(1).locator('[data-stroke-id]')).toHaveCount(1);
  await page.getByRole('button',{name:'Redo'}).click();await expect(rows.nth(1).locator('[data-stroke-id]')).toHaveCount(0);
  await draw(page,0);await page.getByRole('button',{name:'Eraser'}).click();await draw(page,0);await expect(rows.first().locator('[data-stroke-id]')).toHaveCount(0);
  await page.getByRole('button',{name:'Delete line 2'}).click();await expect(rows).toHaveCount(1);
});
test('navigation preserves current tab work and JSON/SVG downloads',async({page})=>{
  await page.goto('/');const q=await page.getByTestId('question').innerText();await draw(page);
  await page.getByRole('button',{name:'Next question'}).click();await expect(page.getByTestId('ink-row').locator('[data-stroke-id]')).toHaveCount(0);
  await page.getByRole('button',{name:'Previous'}).click();await expect(page.getByTestId('question')).toHaveText(q);await expect(page.getByTestId('ink-row').locator('[data-stroke-id]')).toHaveCount(1);
  for(const extension of ['JSON','SVG']){
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export '+extension}).click()]);
    expect(download.suggestedFilename()).toMatch(new RegExp('\\.'+extension.toLowerCase()+'$'));
  }
});
test('touch input commits and cancellation discards unfinished ink',async({browser})=>{
  const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});const page=await context.newPage();
  try{
    await page.goto('http://127.0.0.1:4174');const surface=page.getByTestId('ink-surface');await surface.scrollIntoViewIfNeeded();const b=await surface.boundingBox();if(!b)throw new Error('Missing surface');
    await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await expect(surface.locator('[data-stroke-id]')).toHaveCount(1);
    await page.mouse.move(b.x+b.width/2+20,b.y+b.height/2);await page.mouse.down();
    await surface.dispatchEvent('pointercancel',{pointerId:1,pointerType:'mouse',isPrimary:true});
    await page.mouse.up();await expect(surface.locator('[data-stroke-id]')).toHaveCount(1);
  }finally{await context.close();}
});
