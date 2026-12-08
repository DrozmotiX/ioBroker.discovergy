const { expect } = require('chai');
const { meterStatus } = require('../lib/helpers');
const { InexogyApi, ApiError, errorCode } = require('../lib/inexogyApi');

describe('meterStatus (overview page)', () => {
    it('marks meters that are no longer in the account as removed', () => {
        expect(meterStatus({ listed: false, outdated: true, result: 'ok', readingTs: 1 })).to.equal('removed');
    });
    it('marks meters without measurement for 30 days as outdated', () => {
        expect(meterStatus({ listed: true, outdated: true })).to.equal('outdated');
    });
    it('shows errors and HTTP 429 of the last request', () => {
        expect(meterStatus({ listed: true, outdated: false, result: 'error', readingTs: 1 })).to.equal('error');
        expect(meterStatus({ listed: true, outdated: false, result: 'rateLimited', readingTs: 1 })).to.equal('error');
    });
    it('waits for the first reading, then ok', () => {
        expect(meterStatus({ listed: true, outdated: false })).to.equal('waiting');
        expect(meterStatus({ listed: true, outdated: false, result: 'ok', readingTs: 1 })).to.equal('ok');
    });
});

describe('errorCode (connection test)', () => {
    it('maps HTTP answers', () => {
        expect(errorCode(new ApiError(401, ''))).to.equal('auth');
        expect(errorCode(new ApiError(403, ''))).to.equal('auth');
        expect(errorCode(new ApiError(429, ''))).to.equal('rateLimit');
        expect(errorCode(new ApiError(500, ''))).to.equal('http');
    });
    it('maps timeout, invalid answer and network errors', () => {
        const timeout = new Error('timeout');
        timeout.name = 'TimeoutError';
        expect(errorCode(timeout)).to.equal('timeout');
        expect(errorCode(new SyntaxError('bad json'))).to.equal('answer');
        expect(errorCode(new TypeError('fetch failed'))).to.equal('network');
    });
});

describe('InexogyApi.authMode', () => {
    it('reports none, oauth2 and basic', () => {
        const api = new InexogyApi({ username: 'a', password: 'b' });
        expect(api.authMode()).to.equal('none');
        api.token = { accessToken: 'AT', expiresAt: Date.now() + 60000, refreshExpiresAt: 0 };
        expect(api.authMode()).to.equal('oauth2');
        api.basicUntil = Date.now() + 60000;
        expect(api.authMode()).to.equal('basic');
        expect(new InexogyApi({ username: 'a', password: 'b', useOAuth: false }).authMode()).to.equal('basic');
    });
});
