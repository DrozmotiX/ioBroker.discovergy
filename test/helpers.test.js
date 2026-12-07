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

describe('describeHttpError', () => {
    it('explains the status', () => {
        expect(helpers.describeHttpError(401, '')).to.match(/^HTTP 401: access denied/);
        expect(helpers.describeHttpError(403)).to.match(/access denied/);
        expect(helpers.describeHttpError(429, 'Too Many Requests')).to.match(
            /too many requests.*response: Too Many Requests/,
        );
        expect(helpers.describeHttpError(504, '<html>\n gateway  </html>')).to.match(
            /not available.*response: <html> gateway <\/html>/,
        );
        expect(helpers.describeHttpError(400, 'x')).to.match(/unexpected answer/);
    });

    it('shortens long answers', () => {
        expect(helpers.shorten('a'.repeat(300))).to.have.length(201);
    });
});

describe('retryDelayMinutes', () => {
    it('grows to 30 minutes', () => {
        expect([0, 1, 2, 3, 4, 10].map(helpers.retryDelayMinutes)).to.deep.equal([1, 5, 15, 30, 30, 30]);
    });
});
