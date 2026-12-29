import RfqCsBasePage from './RfqCsBasePage';
import RfqCsBudgetUsagePage from './RfqCsBudgetUsage';

// Step 2: create and approve a PR with a budget and the checked product.
class RfqCsPurchaseRequisitionPage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.priority = page.getByLabel('Priority');
        this.department = this.field('department_id');
        this.budget = page.locator('#budget_id_0');
        this.requisitionType = page.getByRole('combobox', { name: 'Requisition Type' });
        this.prType = page.getByRole('combobox', { name: 'PR Type' });
        this.addLine = page.getByRole('button', { name: 'Add a line' });
        this.productCell = page.locator('.o_data_cell').first();
        this.productInput = page.locator('.o_selected_row .o-autocomplete--input').first();
        this.qty = page.locator('td[name="product_qty"] input.o_input');
        this.discardButton = page.getByRole('button', { name: 'Discard changes' });
        this.submitButton = page.getByRole('button', { name: 'Submit' });
    }

    // With no name, take the fifth department: the one the existing PurchaseRequisition page
    // reaches with four ArrowDown keys. Clicking it does not depend on how fast the list loads.
    async chooseDepartment(name) {
        if (name) {
            // Listed as "Civil:Operations - CCDL", but the ERP only finds it by "Civil"
            await this.pick(this.department, name, [], name.split(':')[0]);
        } else {
            await this.department.click();
            const fifth = this.dropdownItems.nth(4);
            await fifth.waitFor({ state: 'visible', timeout: 15000 });
            const expected = (await fifth.innerText()).trim();
            await fifth.click();
            await this.settle();
            const chosen = (await this.department.inputValue()).trim();
            if (chosen !== expected) throw new Error(`Department shows "${chosen}", expected "${expected}"`);
        }
        return (await this.department.inputValue()).trim();
    }

    async openNew() {
        await this.openMenu('Purchase', 'Orders', 'Purchase Requisition');
        await this.newButton.click();
        await this.settle();
    }

    // See on a blank PR which budget will be used, then read it in the Budget module.
    // Nothing is saved, so no PR is left behind when the budget cannot be used.
    async findBudget({ department, budget }) {
        await this.openNew();
        const departmentName = await this.chooseDepartment(department);
        const budgetName = await this.pick(this.budget, budget);
        await this.discardButton.click();
        await this.settle();
        const details = await new RfqCsBudgetUsagePage(this.page).findBudget(departmentName, budgetName);
        return { ...details, departmentName, budgetName };
    }

    async createPR({ product, qty, department, budget }) {
        await this.openNew();
        await this.priority.selectOption({ label: 'High' });

        const departmentName = await this.chooseDepartment(department);
        const budgetName = await this.pick(this.budget, budget);

        await this.requisitionType.selectOption({ label: 'Local Purchase' });
        await this.prType.selectOption({ label: 'Factory PR' });

        await this.addLine.click();
        await this.productCell.click();
        const prProduct = await this.pick(this.productInput, product);
        await this.qty.fill(String(qty));
        await this.save();

        const prNumber = await this.recordName();
        const draftStatus = await this.status();

        await this.act(this.submitButton);
        const approvals = await this.approveAll();
        return {
            prNumber, prProduct, departmentName, budgetName, draftStatus, approvals,
            finalStatus: await this.status(),
        };
    }
}

export default RfqCsPurchaseRequisitionPage;
