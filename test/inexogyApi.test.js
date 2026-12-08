const { expect } = require('chai');
const { InexogyApi, ApiError, TOKEN_URL } = require('../lib/inexogyApi');

/**
 * Replace global fetch by a scripted fake.
 *
 * @param {(url: string, init: any) => {status: number, body: any}} handler answers per request
 * @returns {{calls: {url: string, init: any}[], restore: () => void}} recorded calls
 */
function fakeFetch(handler) {
    const original = global.fetch;
    const calls = [];
    global.fetch = async (url, init) => {
        calls.push({ url, init });
        const { status, body } = handler(url, init, calls.length);
        const text = typeof body === 'string' ? body : JSON.stringify(body);
        return { ok: status >= 200 && status < 300, status, text: async () => text };
    };
    return { calls, restore: () => (global.fetch = original) };
}

const token = { access_token: 'AT', expires_in: 300, refresh_token: 'RT', refresh_expires_in: 1800 };
const silent = { debug: () => {}, info: () => {}, warn: () => {} };

describe('InexogyApi', () => {
    let fake;
    afterEach(() => fake && fake.restore());

    it('uses an OAuth 2 bearer token from the password grant', async () => {
        fake = fakeFetch(url => (url === TOKEN_URL ? { status: 200, body: token } : { status: 200, body: [] }));
        const api = new InexogyApi({ username: 'user@example.com', password: 'secret', log: silent });
        await api.get('meters');
        await api.get('meters');
        expect(fake.calls).to.have.length(3); // one login, two data requests
        expect(fake.calls[0].init.body).to.include('grant_type=password').and.include('client_id=public-api-direct');
        expect(fake.calls[1].init.headers.Authorization).to.equal('Bearer AT');
    });

    it('reports wrong credentials as 401 without fallback', async () => {
        fake = fakeFetch(() => ({ status: 401, body: { error: 'invalid_grant' } }));
        const api = new InexogyApi({ username: 'u', password: 'p', log: silent });
        try {
            await api.get('meters');
            expect.fail('should throw');
        } catch (error) {
            expect(error).to.be.instanceOf(ApiError);
            expect(error.status).to.equal(401);
        }
        expect(fake.calls).to.have.length(1);
    });

    it('falls back to Basic Auth if the identity server is not available', async () => {
        const warnings = [];
        fake = fakeFetch(url => (url === TOKEN_URL ? { status: 503, body: 'down' } : { status: 200, body: [] }));
        const api = new InexogyApi({
            username: 'u',
            password: 'p',
            log: { ...silent, warn: msg => warnings.push(msg) },
        });
        await api.get('meters');
        await api.get('meters');
        expect(fake.calls.map(c => c.url === TOKEN_URL)).to.deep.equal([true, false, false]);
        expect(fake.calls[1].init.headers.Authorization).to.equal(`Basic ${Buffer.from('u:p').toString('base64')}`);
        expect(warnings).to.have.length(1);
    });

    it('logs in again once if the token is rejected', async () => {
        fake = fakeFetch((url, init, n) => {
            if (url === TOKEN_URL) {
                return { status: 200, body: { ...token, access_token: `AT${n}` } };
            }
            return init.headers.Authorization === 'Bearer AT1' ? { status: 401, body: '' } : { status: 200, body: [] };
        });
        const api = new InexogyApi({ username: 'u', password: 'p', log: silent });
        await api.get('meters');
        expect(fake.calls.map(c => c.init.headers && c.init.headers.Authorization)).to.deep.equal([
            undefined,
            'Bearer AT1',
            undefined,
            'Bearer AT3',
        ]);
    });

    it('refreshes an expired access token with the refresh token', async () => {
        fake = fakeFetch(url => (url === TOKEN_URL ? { status: 200, body: token } : { status: 200, body: [] }));
        const api = new InexogyApi({ username: 'u', password: 'p', log: silent });
        await api.get('meters');
        api.token.expiresAt = Date.now() - 1;
        await api.get('meters');
        expect(fake.calls[2].init.body).to.include('grant_type=refresh_token').and.include('refresh_token=RT');
    });

    it('throws ApiError with status for data errors', async () => {
        fake = fakeFetch(() => ({ status: 429, body: 'Too Many Requests' }));
        const api = new InexogyApi({ username: 'u', password: 'p', log: silent, useOAuth: false });
        try {
            await api.get('last_reading', { meterId: 'x' });
            expect.fail('should throw');
        } catch (error) {
            expect(error.status).to.equal(429);
            expect(error.message).to.match(/too many requests/);
        }
        expect(fake.calls[0].url).to.match(/last_reading\?meterId=x$/);
    });
});
