'use strict';

const BASE_URL = 'https://api.inexogy.com/public/v1';
const REQUEST_TIMEOUT_MS = 15000;

/**
 * Minimal client for the inexogy API.
 */
class InexogyApi {
    /**
     * @param {object} options client options
     * @param {string} options.username e-mail address of the inexogy account
     * @param {string} options.password password of the inexogy account
     * @param {number} [options.timeoutMs] timeout per request in ms
     */
    constructor(options) {
        this.username = options.username;
        this.password = options.password;
        this.timeoutMs = options.timeoutMs || REQUEST_TIMEOUT_MS;
    }

    /**
     * @returns {string} value of the Authorization header
     */
    authorizationHeader() {
        return `Basic ${Buffer.from(`${this.username}:${this.password}`).toString('base64')}`;
    }

    /**
     * GET request to a data endpoint.
     *
     * @param {string} endpoint e.g. 'meters' or 'last_reading'
     * @param {Record<string, string>} [params] query parameters
     * @returns {Promise<Response>} fetch response
     */
    async get(endpoint, params) {
        const query = params ? `?${new URLSearchParams(params).toString()}` : '';
        return fetch(`${BASE_URL}/${endpoint}${query}`, {
            headers: {
                Authorization: this.authorizationHeader(),
                Accept: 'application/json, text/plain',
            },
            signal: AbortSignal.timeout(this.timeoutMs),
        });
    }
}

/**
 * @param {any} error error thrown by fetch
 * @returns {boolean} true if the request was aborted by the timeout
 */
function isTimeout(error) {
    return !!error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

module.exports = { InexogyApi, isTimeout, BASE_URL, REQUEST_TIMEOUT_MS };
