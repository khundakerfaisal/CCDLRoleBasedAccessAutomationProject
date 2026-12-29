import RfqCsBasePage from './RfqCsBasePage';

// Step 7: create the MRR for the confirmed PO in Inventory and receive the product.
// Stages: Initiator > Reviewer > Approver > Approved.
class RfqCsMRRPage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.mrrType = page.getByRole('combobox', { name: 'MRR Type' });
        this.purchaseOrder = this.field('purchase_order_id');
        this.sendForReview = page.getByRole('button', { name: 'Send For Review', exact: true });
        this.reviewed = page.getByRole('button', { name: 'Reviewed', exact: true });
        this.validateButton = page.getByRole('button', { name: 'Validate', exact: true }).first();
    }

    async receive(poNumber) {
        await this.openMenu('Inventory', 'Operations', 'MRR');
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        // After a stopped run, continue the unsent MRR of this PO instead of making a second one
        const unsent = this.rows.filter({ hasText: `MRR Of ${poNumber}` }).filter({ hasText: 'Initiator' });
        if (await unsent.count()) {
            await unsent.first().click();
            await this.sendForReview.waitFor({ state: 'visible', timeout: 15000 });
            await this.settle();
        } else {
            await this.create(poNumber);
        }
        const mrrNumber = await this.recordName();
        const source = await this.page.locator('.o_field_widget[name="origin"]').first().innerText();

        // The flow has no QC step, so go on without QC
        await this.act(this.sendForReview, 'move forward without QC required');
        await this.act(this.reviewed);
        await this.act(this.validateButton);
        return { mrrNumber, fromThisPo: source.includes(poNumber), status: await this.status() };
    }

    async create(poNumber) {
        await this.newButton.click();
        await this.settle();
        await this.mrrType.selectOption({ label: 'Local' });
        await this.settle();
        await this.pick(this.purchaseOrder, poNumber);
        // The ERP fills in the products and quantities of the PO
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        await this.save();
    }
}

export default RfqCsMRRPage;
