import {test,expect} from '@playwright/test';
test('math inspector parses exact expressions and equations locally; explicit recognition handoff',async({page})=>{
 await page.goto('/recognition-lab');
 await expect(page.getByRole('heading',{name:'6 · Mathematics inspector (M2.1b)'})).toBeVisible();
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

test('linear analysis, equivalence, domain rejection and configurable generator',async({page})=>{
 await page.goto('/recognition-lab');
 const input=page.getByRole('textbox',{name:'Mathematical input'}),analysis=page.getByTestId('linear-analysis');
 await expect(analysis).toContainText('x = 4');await expect(page.getByTestId('equivalence')).toContainText('Equivalent — same solution set');
 await input.fill('3x=22');await expect(analysis).toContainText('x = 22/3');
 await expect(page.getByTestId('equivalence')).toContainText('Not equivalent');
 await page.getByRole('textbox',{name:'Compare equation'}).fill('x=22/3');await expect(page.getByTestId('equivalence')).toContainText('Equivalent — same solution set');
 await input.fill('x/x=1');await expect(analysis).toContainText('variable-denominator');await expect(page.getByTestId('equivalence')).toContainText('Undetermined');
 await input.fill('2x+1=2x+1');await expect(analysis).toContainText('All real numbers');
 await input.fill('2x+1=2x+2');await expect(analysis).toContainText('No solution');
 await page.getByRole('combobox',{name:'Question family'}).selectOption('linear-fraction-coefficient');
 await page.getByRole('combobox',{name:'Solution type'}).selectOption('rational');
 const prompt=await page.getByTestId('generated-question').innerText(),solution=await page.getByTestId('generated-solution').innerText();
 await page.getByRole('button',{name:'Analyze generated question'}).click();await expect(input).toHaveValue(prompt);await expect(analysis).toContainText('x = '+solution);
 await page.getByRole('button',{name:'Next generated question'}).click();await page.getByRole('button',{name:'Previous generated question'}).click();await expect(page.getByTestId('generated-question')).toHaveText(prompt);
});
