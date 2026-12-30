import RfqCsRfqQuotationPage from '../RFQAndCsFlowPages/RfqCsRfqQuotation';

// Before step 4: create the RFQ from the PR with only one quotation.
// The ERP refuses a Notesheet for an RFQ that has more than one.
// Same ERP screen as in the RFQ/CS flow. The notesheet also needs the number of the quotation.
class NotesheetRfqQuotationPage extends RfqCsRfqQuotationPage {
    async createRfqWithOneQuotation(prNumber, vendor) {
        const { rfqNumber, quotations: [quotation], savedTotals: [savedTotal] } = await this.createRfq(prNumber, [vendor]);
        // The quotation list is still open
        const quotationCount = await this.rows.count();
        const number = (await this.rows.first().locator('td[name="name"]').innerText()).trim();
        return { rfqNumber, quotation: { ...quotation, number }, savedTotal, quotationCount };
    }
}

export default NotesheetRfqQuotationPage;
