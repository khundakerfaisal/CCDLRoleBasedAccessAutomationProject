import RfqCsBasePage from '../RFQAndCsFlowPages/RfqCsBasePage';
import RfqCsLocalPOPage from '../RFQAndCsFlowPages/RfqCsLocalPO';

// Step 5: create a Local PO from the agreement. Submit and confirm (approvePO) work as in the RFQ/CS flow.
class AgreementLocalPOPage extends RfqCsLocalPOPage {
    constructor(page) {
        super(page);
        this.purchaseBase = page.locator('.o_form_view .o_field_widget[name="purchase_base"] select');
        this.supplier = this.field('partner_id');
        this.agreement = this.field('agreement_id');
        this.requisition = this.field('purchase_request_id');
        this.poDate = this.field('po_date');
    }

    // Fill the form without saving it.
    async fillPO({ vendor, agreementNumber, prNumber, unitPrice }) {
        await this.openMenu('Purchase', 'Orders', 'Local Purchase');
        await this.newButton.click();
        await this.settle();
        await this.purchaseBase.selectOption({ label: 'Agreement' });
        await this.settle();
        await this.pick(this.supplier, vendor);
        await this.pick(this.agreement, agreementNumber);
        await this.pick(this.requisition, prNumber);

        // The ERP fills in the products and quantities of the PR, with price 0
        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        const count = await this.rows.count();
        if (count !== 1) throw new Error(`Expected one product line from ${prNumber}, found ${count}`);
        const price = this.rows.first().locator('td[name="price_unit"]');
        await price.click();
        await price.locator('input').fill(String(unitPrice));
        await price.locator('input').press('Tab');
        await this.settle();
    }

    async setPoDate(value) {
        await this.poDate.fill(value);
        await this.poDate.press('Tab');
        await this.settle();
    }

    async savePO() {
        await this.save();
        const line = this.rows.first();
        const cell = async name => (await this.fullText(line.locator(`td[name="${name}"]`))).trim();
        return {
            poNumber: await this.recordName(),
            poUrl: this.page.url(),
            supplier: (await this.supplier.inputValue()).trim(),
            agreement: (await this.agreement.inputValue()).trim(),
            requisition: (await this.requisition.inputValue()).trim(),
            poDate: (await this.poDate.inputValue()).trim(),
            product: await cell('product_id'),
            qty: RfqCsBasePage.toNumber(await cell('product_qty')),
            unitPrice: RfqCsBasePage.toNumber(await cell('price_unit')),
        };
    }
}

export default AgreementLocalPOPage;
