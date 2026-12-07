const { expect } = require('chai');
const helpers = require('../lib/helpers');

describe('helpers', () => {
    describe('validateInterval', () => {
        it('keeps valid values', () => {
            expect(helpers.validateInterval(30)).to.deep.equal({ seconds: 30, valid: true });
            expect(helpers.validateInterval(1)).to.deep.equal({ seconds: 1, valid: true });
            expect(helpers.validateInterval(1800)).to.deep.equal({ seconds: 1800, valid: true });
            expect(helpers.validateInterval('60')).to.deep.equal({ seconds: 60, valid: true });
        });

        it('falls back to 30 s for empty, 0 and invalid values', () => {
            for (const value of ['', null, undefined, 0, -5, 1801, 'abc', NaN]) {
                expect(helpers.validateInterval(value)).to.deep.equal({ seconds: 30, valid: false });
            }
        });
    });
});
