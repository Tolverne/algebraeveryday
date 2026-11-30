import {test,expect} from '@playwright/test';
test('transformation lab exposes local validity, evidence and original relation independently',async({page})=>{
 await page.goto('/recognition-lab');await expect(page.getByRole('heading',{name:'7 · Transformation laboratory (M2.2a)'})).toBeVisible();
 const a=page.getByTestId('transition-1'),b=page.getByTestId('transition-2');
 await expect(a).toContainText('add-constant');await expect(b).toContainText('scale-both-sides');
 await page.getByRole('combobox',{name:'Transformation example'}).selectOption('1');
 await expect(a).toContainText('wrong-inverse-additive');await expect(a).toContainText('Solution set changed');
 await expect(b).toContainText('Valid local step');await expect(b).toContainText('Original question: not-equivalent');
 await page.getByRole('combobox',{name:'Transformation example'}).selectOption('2');await expect(a).toContainText('equivalent-unexplained');
 await page.getByRole('combobox',{name:'Transformation example'}).selectOption('3');await expect(a).toContainText('combined-inverse-operations');
 await page.getByRole('textbox',{name:'Transformation working'}).fill('x/x=1\nx=2');await expect(a).toContainText('Undetermined');await expect(b).toContainText('Undetermined');
 await page.getByRole('button',{name:'Append top recognition candidate as text'}).click();await expect(page.getByTestId('transition-3')).toBeVisible();
});
