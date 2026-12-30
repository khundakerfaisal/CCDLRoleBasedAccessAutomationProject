import RfqCsBasePage from '../RFQAndCsFlowPages/RfqCsBasePage';
import RfqCsLocalPOPage from '../RFQAndCsFlowPages/RfqCsLocalPO';

// Step 5: create a Local PO from the Notesheet. Submit and confirm (approvePO) work as in the RFQ/CS flow.
class NotesheetLocalPOPage extends RfqCsLocalPOPage {
    constructor(page) {
        super(page);
        this.purchaseBase = page.locator('.o_form_view .o_field_widget[name="purchase_base"] select');
        this.notesheet = this.field('notesheet_id');
        this.poDate = this.field('po_date');
    }

    // Fill the form without saving it. The ERP takes the vendor, PR, products and
    // unit price from the notesheet. It locks the price here, so the price is typed on the notesheet.
    async fillPO({ notesheetNumber }) {
        await this.openMenu('Purchase', 'Orders', 'Local Purchase');
        await this.newButton.click();
        await this.settle();
        await this.purchaseBase.selectOption({ label: 'Notesheet' });
        await this.settle();
        await this.pick(this.notesheet, notesheetNumber);

        await this.rows.first().waitFor({ state: 'visible', timeout: 15000 });
        const count = await this.rows.count();
        if (count !== 1) throw new Error(`Expected one product line from ${notesheetNumber}, found ${count}`);
    }

    async savePO() {
        await this.save();
        const text = async name => (await this.fullText(
            this.page.locator(`.o_form_view .o_field_widget[name="${name}"]`).first())).trim();
        const cell = async name => (await this.fullText(this.rows.first().locator(`td[name="${name}"]`))).trim();
        return {
            poNumber: await this.recordName(),
            poUrl: this.page.url(),
            supplier: await text('partner_id'),
            notesheet: await text('notesheet_id'),
            requisition: await text('pr_names_str'),
            poDate: (await this.poDate.inputValue()).trim(),
            product: await cell('product_id'),
            qty: RfqCsBasePage.toNumber(await cell('product_qty')),
            unitPrice: RfqCsBasePage.toNumber(await cell('price_unit')),
        };
    }
}

export default NotesheetLocalPOPage;
