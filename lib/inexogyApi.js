'use strict';

const { describeHttpError } = require('./helpers');

const BASE_URL = 'https://api.inexogy.com/public/v1';
const REQUEST_TIMEOUT_MS = 15000;
// OAuth 2 (password grant) as defined in the inexogy OpenAPI (security scheme "keycloak")
const TOKEN_URL = 'https://idp.inexogy.com/realms/inexogy-general/protocol/openid-connect/token';
const CLIENT_ID = 'public-api-direct';
const TOKEN_MARGIN_MS = 30000; // renew tokens 30 s before they expire
const BASIC_FALLBACK_MS = 3600000; // after a failed OAuth 2 login use Basic Auth for one hour

/**
 * Error answer (non-2xx) of the inexogy API.
 */
class ApiError extends Error {
    /**
     * @param {number} status HTTP status
     * @param {string} body response text
     */
    constructor(status, body) {
        super(describeHttpError(status, body));
        this.name = 'ApiError';
        this.status = status;
        this.body = body;
        /** @type {string | undefined} OAuth error code of the identity server */
        this.tokenError = undefined;
    }
}

/**
 * Client for the inexogy API.
 *
 * Authentication: OAuth 2 access token (password grant at the inexogy identity server, as defined in the
 * inexogy OpenAPI). If the identity server is not reachable or does not accept the grant, the client falls back
 * to HTTP Basic Auth for one hour and then tries OAuth 2 again.
 */
class InexogyApi {
    /**
     * @param {object} options client options
     * @param {string} options.username e-mail address of the inexogy account
     * @param {string} options.password password of the inexogy account
     * @param {number} [options.timeoutMs] timeout per request in ms
     * @param {{debug: (msg: string) => void, info: (msg: string) => void, warn: (msg: string) => void}} [options.log] logger
     * @param {boolean} [options.useOAuth] false = always Basic Auth
     */
    constructor(options) {
        this.username = options.username;
        this.password = options.password;
        this.timeoutMs = options.timeoutMs || REQUEST_TIMEOUT_MS;
        this.log = options.log || { debug: () => {}, info: () => {}, warn: () => {} };
        this.useOAuth = options.useOAuth !== false;
        /** @type {{accessToken: string, expiresAt: number, refreshToken?: string, refreshExpiresAt: number} | null} */
        this.token = null;
        this.basicUntil = 0;
        this.basicLogged = false;
    }

    /**
     * @returns {string} value of the Authorization header for Basic Auth
     */
    basicAuthorization() {
        return `Basic ${Buffer.from(`${this.username}:${this.password}`).toString('base64')}`;
    }

    /**
     * Request a token at the identity server.
     *
     * @param {Record<string, string>} form form parameters (grant)
     * @returns {Promise<string>} new access token (also stored in this.token); throws ApiError on errors
     */
    async requestToken(form) {
        const response = await fetch(TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
            body: new URLSearchParams({ client_id: CLIENT_ID, ...form }).toString(),
            signal: AbortSignal.timeout(this.timeoutMs),
        });
        const body = await response.text();
        if (!response.ok) {
            const error = new ApiError(response.status, body);
            error.tokenError = parseOAuthError(body);
            throw error;
        }
        const data = JSON.parse(body);
        const now = Date.now();
        this.token = {
            accessToken: data.access_token,
            expiresAt: now + (Number(data.expires_in) || 300) * 1000,
            refreshToken: data.refresh_token,
            refreshExpiresAt: now + (Number(data.refresh_expires_in) || 0) * 1000,
        };
        return this.token.accessToken;
    }

    /**
     * Make sure a valid access token is available (refresh or new login).
     *
     * @returns {Promise<string | null>} access token, or null if Basic Auth has to be used
     */
    async accessToken() {
        const now = Date.now();
        if (this.token && this.token.expiresAt - TOKEN_MARGIN_MS > now) {
            return this.token.accessToken;
        }
        if (this.token && this.token.refreshToken && this.token.refreshExpiresAt - TOKEN_MARGIN_MS > now) {
            try {
                const accessToken = await this.requestToken({
                    grant_type: 'refresh_token',
                    refresh_token: this.token.refreshToken,
                });
                this.log.debug('[auth] OAuth 2 access token refreshed');
                return accessToken;
            } catch (error) {
                this.log.debug(`[auth] Token refresh failed, new login: ${error}`);
            }
        }
        this.token = null;
        try {
            const accessToken = await this.requestToken({
                grant_type: 'password',
                username: this.username,
                password: this.password,
            });
            this.log.debug('[auth] OAuth 2 access token received');
            if (this.basicLogged) {
                this.log.info('[auth] OAuth 2 login works again, Basic Auth no longer used');
                this.basicLogged = false;
            }
            return accessToken;
        } catch (error) {
            if (error instanceof ApiError && error.tokenError === 'invalid_grant') {
                // wrong e-mail address or password: no fallback, Basic Auth would fail as well
                throw new ApiError(401, 'login at the inexogy identity server failed (invalid_grant)');
            }
            this.basicUntil = Date.now() + BASIC_FALLBACK_MS;
            if (!this.basicLogged) {
                this.basicLogged = true;
                this.log.warn(
                    `[auth] OAuth 2 login not possible (${error instanceof Error ? error.message : error}), using Basic Auth for the next hour`,
                );
            }
            return null;
        }
    }

    /**
     * @returns {Promise<string>} value of the Authorization header
     */
    async authorizationHeader() {
        if (!this.useOAuth || Date.now() < this.basicUntil) {
            return this.basicAuthorization();
        }
        const token = await this.accessToken();
        return token ? `Bearer ${token}` : this.basicAuthorization();
    }

    /**
     * Authentication used for the last request, shown on the overview page of the admin.
     *
     * @returns {'oauth2' | 'basic' | 'none'} oauth2 = access token, basic = Basic Auth (fallback), none = no request yet
     */
    authMode() {
        if (!this.useOAuth || Date.now() < this.basicUntil) {
            return 'basic';
        }
        return this.token ? 'oauth2' : 'none';
    }

    /**
     * GET request to a data endpoint.
     *
     * @param {string} endpoint e.g. 'meters' or 'last_reading'
     * @param {Record<string, string>} [params] query parameters
     * @returns {Promise<any>} parsed JSON answer, throws ApiError for non-2xx answers
     */
    async get(endpoint, params) {
        const query = params ? `?${new URLSearchParams(params).toString()}` : '';
        const url = `${BASE_URL}/${endpoint}${query}`;
        let authorization = await this.authorizationHeader();
        let response = await this.fetchData(url, authorization);
        if (response.status === 401 && authorization.startsWith('Bearer ')) {
            // token no longer valid (e.g. revoked): one new login and retry
            this.token = null;
            authorization = await this.authorizationHeader();
            response = await this.fetchData(url, authorization);
        }
        const body = await response.text();
        if (!response.ok) {
            throw new ApiError(response.status, body);
        }
        return JSON.parse(body);
    }

    /**
     * @param {string} url full URL
     * @param {string} authorization Authorization header
     * @returns {Promise<Response>} fetch response
     */
    async fetchData(url, authorization) {
        return fetch(url, {
            headers: { Authorization: authorization, Accept: 'application/json, text/plain' },
            signal: AbortSignal.timeout(this.timeoutMs),
        });
    }
}

/**
 * @param {string} body answer of the identity server
 * @returns {string | undefined} OAuth error code, e.g. invalid_grant
 */
function parseOAuthError(body) {
    try {
        return JSON.parse(body).error;
    } catch {
        return undefined;
    }
}

/**
 * @param {any} error error thrown by fetch
 * @returns {boolean} true if the request was aborted by the timeout
 */
function isTimeout(error) {
    return !!error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

/**
 * Short error code for the admin (connection test, overview page).
 *
 * @param {any} error error thrown by the API client
 * @returns {'auth' | 'rateLimit' | 'timeout' | 'http' | 'answer' | 'network'} error code
 */
function errorCode(error) {
    if (error instanceof ApiError) {
        if (error.status === 401 || error.status === 403) {
            return 'auth';
        }
        return error.status === 429 ? 'rateLimit' : 'http';
    }
    if (isTimeout(error)) {
        return 'timeout';
    }
    return error instanceof SyntaxError ? 'answer' : 'network';
}

module.exports = { InexogyApi, ApiError, isTimeout, errorCode, BASE_URL, TOKEN_URL, REQUEST_TIMEOUT_MS };
