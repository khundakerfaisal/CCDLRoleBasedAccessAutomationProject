import RfqCsBasePage from './RfqCsBasePage';

// Step 4: award the lowest priced vendor on the Comparative Statement.
class RfqCsComparativeStatementPage extends RfqCsBasePage {
    constructor(page) {
        super(page);
        this.compareButton = page.getByRole('button', { name: 'Compare' });
        this.editButton = page.getByRole('button', { name: 'Edit' });
        this.awardedQty = page.locator('.o_purchase_selected_qty');
        this.saveButton = page.getByRole('button', { name: 'Save' });
        this.sendForApproval = page.locator('#btn_send_for_approval');
    }

    static lowest(quotations) {
        return quotations.reduce((best, q) => (q.price < best.price ? q : best));
    }

    async awardLowest({ rfqNumber, prNumber, quotations, qty }) {
        const winner = RfqCsComparativeStatementPage.lowest(quotations);

        await this.openMenu('Purchase', 'Orders', 'Comparative Statement');
        await this.rows.first().click();
        const form = this.page.locator('.o_form_view');
        await form.waitFor({ state: 'visible' });
        await this.settle();
        const text = await this.fullText(form);
        if (!text.includes(rfqNumber) || !text.includes(prNumber)) {
            throw new Error(`Newest CS does not belong to ${rfqNumber} / ${prNumber}`);
        }
        const csNumber = await this.recordName();

        await this.act(this.compareButton);
        await this.act(this.editButton);
        await this.awardedQty.first().waitFor({ state: 'visible', timeout: 10000 });

        const index = await this.indexOfVendor(winner.vendor);
        for (let i = 0; i < await this.awardedQty.count(); i++) {
            const input = this.awardedQty.nth(i);
            if (i === index) await input.fill(String(qty));
            else if (Number(await input.inputValue()) > 0) await input.fill('0');
        }
        const awardedQty = Number(await this.awardedQty.nth(index).inputValue());
        await this.act(this.saveButton);

        await this.sendForApproval.scrollIntoViewIfNeeded();
        await this.act(this.sendForApproval);
        const approvals = await this.approveAll();
        return { csNumber, winner, awardedQty, approvals };
    }

    // Find the vendor's quantity box: same table row as the vendor, or same column.
    async indexOfVendor(vendor) {
        const matches = await this.awardedQty.evaluateAll((inputs, name) => {
            const found = [];
            inputs.forEach((input, i) => {
                const box = input.getBoundingClientRect();
                const middle = box.left + box.width / 2;
                const cells = [...input.closest('table').querySelectorAll('th, td')]
                    .filter(c => c.innerText.includes(name));
                const hit = cells.some(c => {
                    if (c.parentElement === input.closest('tr')) return true;
                    if (c.parentElement.querySelector('.o_purchase_selected_qty')) return false;
                    const r = c.getBoundingClientRect();
                    return r.left <= middle && middle <= r.right;
                });
                if (hit) found.push(i);
            });
            return found;
        }, vendor);
        if (matches.length !== 1) {
            throw new Error(`Expected one awarded quantity box for "${vendor}", found ${matches.length}`);
        }
        return matches[0];
    }
}

export default RfqCsComparativeStatementPage;
