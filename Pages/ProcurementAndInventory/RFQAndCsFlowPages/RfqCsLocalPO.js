import RfqCsBasePage from './RfqCsBasePage';

// Step 5: submit and confirm the Local PO of the CS.
// The ERP creates this PO itself when the CS is approved. Using "New" would make a second PO.
class RfqCsLocalPOPage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.supplier = this.field('cs_partner_id');
        this.submitButton = page.getByRole('button', { name: 'Submit' });
        this.confirmOrder = page.getByRole('button', { name: 'Confirm Order' });
    }

    async openPO(csNumber) {
        await this.openMenu('Purchase', 'Orders', 'Local Purchase');
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        const row = this.rows.filter({ hasText: csNumber });
        const count = await row.count();
        if (count !== 1) throw new Error(`Expected one Local PO for ${csNumber}, found ${count}`);
        await row.click();
        await this.supplier.waitFor({ state: 'visible', timeout: 15000 });
        await this.settle();

        const cell = async name => RfqCsBasePage.toNumber(
            await this.fullText(this.rows.first().locator(`td[name="${name}"]`)));
        return {
            poNumber: await this.recordName(),
            poUrl: this.page.url(),
            supplier: await this.supplier.inputValue(),
            unitPrice: await cell('price_unit'),
            qty: await cell('product_qty'),
        };
    }

    async approvePO(poUrl) {
        await this.openUrl(poUrl);
        await this.act(this.submitButton);
        // Some set-ups show Approve before Confirm Order
        if (!await this.isVisible(this.confirmOrder)) await this.approveAll();
        await this.act(this.confirmOrder);
        return {
            confirmPending: await this.isVisible(this.confirmOrder, 1000),
            status: await this.status(),
        };
    }
}

export default RfqCsLocalPOPage;
