import {test,expect} from '@playwright/test';
test('math inspector parses exact expressions and equations locally; explicit recognition handoff',async({page})=>{
 await page.goto('/recognition-lab');
 await expect(page.getByRole('heading',{name:'6 · Mathematics inspector (M2.1a)'})).toBeVisible();
 const input=page.getByRole('textbox',{name:'Mathematical input'}),result=page.getByTestId('math-result');
 await expect(result).toContainText('Parsed successfully');
 await expect(result).toContainText('implicit');
 await page.getByRole('combobox',{name:'Math input type'}).selectOption('expression');
 await input.fill('0.1+0.2');await expect(result).toContainText('Exact value: 3/10');
 await input.fill('2/(3-3)');await expect(result).toContainText('Cannot divide by zero');
 await input.fill('sqrt(4)');await expect(result).toContainText('unsupported-token');
 await page.getByRole('button',{name:'Use top recognition candidate'}).click();
 await expect(input).toHaveValue('2x=4');await expect(result).toContainText('Parsed successfully');
 await expect(result).toContainText('Exact value: 4');
});
