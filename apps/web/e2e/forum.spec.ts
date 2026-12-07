import {test,expect} from '@playwright/test';
test('forum entry points render',async({page})=>{await page.goto('http://localhost:3000');await expect(page.getByText(/Ideas grow better/i)).toBeVisible();await page.goto('http://localhost:3000/login');await expect(page.getByRole('button',{name:'Sign in'})).toBeVisible();});
