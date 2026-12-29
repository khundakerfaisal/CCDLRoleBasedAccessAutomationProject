import RfqCsBasePage from './RfqCsBasePage';

// Step 6: P-Usage in Budget > Budget Amount.
// There is one Budget Amount record per department and fiscal year, with one line per budget.
class RfqCsBudgetUsagePage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.budgetAmountMenu = page.locator('.o_menu_sections').getByText('Budget Amount', { exact: true });
    }

    // The fiscal year runs from July to June, e.g. "2026-2027".
    static fiscalYear(date = new Date()) {
        const start = date.getMonth() >= 6 ? date.getFullYear() : date.getFullYear() - 1;
        return `${start}-${start + 1}`;
    }

    // Find this fiscal year's budget of the department and read the line of `budgetName`.
    async findBudget(department, budgetName) {
        await this.openApp('Budget');
        await this.budgetAmountMenu.click();
        await this.settle();
        const year = `Fiscal Year ${RfqCsBudgetUsagePage.fiscalYear()}`;
        const row = this.rows.filter({ hasText: year })
            .filter({ has: this.page.locator('td[name="department_id"]').getByText(department, { exact: true }) });
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        const count = await row.count();
        if (count !== 1) throw new Error(`Expected one Budget Amount for "${department}", ${year}. Found ${count}`);
        await row.click();
        await this.page.locator('.o_form_view').waitFor({ state: 'visible' });
        await this.settle();
        return {
            url: this.page.url(),
            status: await this.status(),
            active: await this.page.locator('.o_field_widget[name="is_active"] input').first().isChecked(),
            fiscalYear: (await this.page.locator('.o_field_widget[name="fiscal_id"]').first().innerText()).trim(),
            usage: await this.lineNumber(budgetName, 'proc_consumed'),
            balance: await this.lineNumber(budgetName, 'proc_balance'),
        };
    }

    async readUsage(url, budgetName) {
        await this.openUrl(url);
        return this.lineNumber(budgetName, 'proc_consumed');
    }

    // A number on the line of this budget: P-Usage is proc_consumed, P-Balance is proc_balance.
    async lineNumber(budgetName, column) {
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        for (const row of await this.rows.all()) {
            const name = (await row.locator('td[name="budget_head_id"]').innerText()).trim();
            if (name === budgetName.trim()) {
                return RfqCsBasePage.toNumber(await row.locator(`td[name="${column}"]`).innerText());
            }
        }
        throw new Error(`Budget "${budgetName}" has no line on ${this.page.url()}`);
    }
}

export default RfqCsBudgetUsagePage;
