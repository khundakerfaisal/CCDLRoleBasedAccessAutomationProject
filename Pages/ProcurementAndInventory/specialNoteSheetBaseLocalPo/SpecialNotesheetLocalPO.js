import AgreementLocalPOPage from '../AgreementBaseLocalPo/AgreementLocalPO';

// Step 4: create a Local PO from the Special Notesheet. The form is the one of the agreement flow
// with another Purchase Base, so saving, submitting and confirming are reused from there.
class SpecialNotesheetLocalPOPage extends AgreementLocalPOPage {
    constructor(page) {
        super(page);
        this.specialNotesheet = this.field('special_ns_id');
    }

    // Fill the form without saving it.
    async fillPO({ vendor, notesheetNumber, prNumber, unitPrice }) {
        await this.openMenu('Purchase', 'Orders', 'Local Purchase');
        await this.newButton.click();
        await this.settle();
        await this.purchaseBase.selectOption({ label: 'Special Notesheet' });
        await this.settle();
        await this.pick(this.supplier, vendor);
        await this.pick(this.requisition, prNumber);
        await this.pick(this.specialNotesheet, notesheetNumber);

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

    async savePO() {
        // The agreement field is not on this form; its place is taken by the Special Notesheet ID
        this.agreement = this.specialNotesheet;
        const { agreement: specialNotesheet, ...po } = await super.savePO();
        return { ...po, specialNotesheet };
    }
}

export default SpecialNotesheetLocalPOPage;
