import RfqCsBasePage from './RfqCsBasePage';

// Step 1: check the product in the Inventory module.
class RfqCsInventoryProductPage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.records = page.locator('.o_data_row, .o_kanban_record:not(.o_kanban_ghost)');
        this.onHand = page.locator('.oe_stat_button').filter({ hasText: 'On Hand' });
    }

    // With no name, the first product in the list is used.
    async checkProduct(name = '') {
        await this.openMenu('Inventory', 'Products', 'Products');
        if (name) await this.search(name);
        const record = this.records.filter({ hasText: name }).first();
        if (!await this.isVisible(record, 15000)) throw new Error(`Product "${name}" not found in Inventory`);
        await record.click();
        await this.page.locator('.o_form_view').waitFor({ state: 'visible' });
        await this.settle();
        return { product: await this.recordName(), productUrl: this.page.url(), onHand: await this.readOnHand() };
    }

    async readOnHand(url) {
        if (url) await this.openUrl(url);
        return RfqCsBasePage.toNumber(await this.onHand.first().innerText());
    }
}

export default RfqCsInventoryProductPage;
