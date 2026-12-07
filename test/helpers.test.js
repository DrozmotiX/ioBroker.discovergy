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

describe('objectUpdate', () => {
    const defaults = { name: 'Power', type: 'number', role: 'value.power', unit: 'W', read: true, write: false };

    it('returns null if nothing changed', () => {
        const obj = { common: { ...defaults }, native: { adapterDefaults: { ...defaults } } };
        expect(helpers.objectUpdate(obj, defaults)).to.equal(null);
    });

    it('keeps changes of the user', () => {
        const obj = {
            common: { ...defaults, name: 'My power', write: true },
            native: { adapterDefaults: { ...defaults } },
        };
        expect(helpers.objectUpdate(obj, defaults)).to.equal(null);
    });

    it('writes properties whose adapter default changed', () => {
        const obj = {
            common: { ...defaults, name: 'My power', role: 'state' },
            native: { adapterDefaults: { ...defaults, role: 'state' } },
        };
        const update = helpers.objectUpdate(obj, defaults);
        expect(update.common).to.deep.equal({ role: 'value.power' });
        expect(update.native.adapterDefaults).to.deep.equal(defaults);
    });

    it('writes all differing properties once for objects of older versions', () => {
        const obj = { common: { ...defaults, role: 'value.power.consumption', name: 'old' }, native: {} };
        expect(helpers.objectUpdate(obj, defaults).common).to.deep.equal({
            role: 'value.power',
            name: 'Power',
        });
    });

    it('always corrects the type', () => {
        const obj = { common: { ...defaults, type: 'string' }, native: { adapterDefaults: { ...defaults } } };
        expect(helpers.objectUpdate(obj, defaults).common).to.deep.equal({ type: 'number' });
    });

    it('writes changed native properties', () => {
        const obj = { common: { ...defaults }, native: { adapterDefaults: { ...defaults }, scale: 1 } };
        expect(helpers.objectUpdate(obj, defaults, { scale: 2 }).native).to.deep.include({ scale: 2 });
    });
});

describe('energyDivisor', () => {
    it('uses the kWhScalingFactor of the meter', () => {
        expect(helpers.energyDivisor(10000000000)).to.equal(10000000000);
        expect(helpers.energyDivisor(500000000)).to.equal(500000000);
        expect(helpers.energyDivisor('20000000000')).to.equal(20000000000);
    });

    it('falls back to 10^10', () => {
        for (const value of [undefined, null, 0, -1, 'x']) {
            expect(helpers.energyDivisor(value)).to.equal(10000000000);
        }
    });
});

describe('isDecreasingReading', () => {
    it('ignores lower values only', () => {
        expect(helpers.isDecreasingReading(100, 99.9)).to.equal(true);
        expect(helpers.isDecreasingReading(100, 0)).to.equal(true);
        expect(helpers.isDecreasingReading(100, 100)).to.equal(false);
        expect(helpers.isDecreasingReading(100, 101)).to.equal(false);
        expect(helpers.isDecreasingReading(undefined, 0)).to.equal(false);
    });
});

describe('isOutdatedMeter', () => {
    const now = Date.UTC(2026, 11, 7);
    const day = 24 * 3600 * 1000;
    it('detects meters without measurement for 30 days', () => {
        expect(helpers.isOutdatedMeter(now - 31 * day, now)).to.equal(true);
        expect(helpers.isOutdatedMeter(now - 29 * day, now)).to.equal(false);
        expect(helpers.isOutdatedMeter(-1, now)).to.equal(false);
        expect(helpers.isOutdatedMeter(undefined, now)).to.equal(false);
    });
});
