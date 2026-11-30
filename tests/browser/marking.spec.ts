import {test,expect} from '@playwright/test';
test('marking laboratory scores methods, ECF, answer only and uncertainty',async({page})=>{
 await page.goto('/recognition-lab');await expect(page.getByRole('heading',{name:'8 · Marking laboratory (M2.2b)'})).toBeVisible();
 const score=page.getByTestId('marking-score'),example=page.getByRole('combobox',{name:'Marking example'});
 await expect(score).toHaveText('3 / 3');
 await example.selectOption('1');await expect(score).toHaveText('1 / 3');await expect(page.getByTestId('criterion-M2')).toContainText('ECF');
 await example.selectOption('2');await expect(score).toHaveText('1 / 3');await expect(page.getByTestId('criterion-M1')).toContainText('0/1');
 await example.selectOption('3');await expect(score).toHaveText('3 / 3');
 await example.selectOption('6');await expect(score).toHaveText('2 / 2');
 await example.selectOption('8');await expect(score).toHaveText('Pending / ungraded');
 await page.getByRole('checkbox',{name:'Row 2 uncertain'}).uncheck();await expect(score).toHaveText('3 / 3');
 await page.getByRole('button',{name:'Append recognition candidate (unconfirmed)'}).click();await expect(score).toHaveText('Pending / ungraded');
 await example.selectOption('10');await expect(page.getByTestId('marking-result')).toContainText('Unsupported question');
});
