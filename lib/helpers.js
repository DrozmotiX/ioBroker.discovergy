'use strict';

/**
 * Small, pure helper functions (no adapter instance needed, unit tested in test/helpers.test.js).
 */

const DEFAULT_INTERVAL_S = 30;
const MIN_INTERVAL_S = 1;
const MAX_INTERVAL_S = 1800;

/**
 * Validate the polling interval from the instance settings.
 * Same limits as the admin page (1 to 1800 s). Empty, 0 or invalid values fall back to 30 s.
 *
 * @param {any} value interval in seconds as stored in the instance settings
 * @returns {{seconds: number, valid: boolean}} interval to use and whether the configured value was valid
 */
function validateInterval(value) {
    const seconds = Number(value);
    if (value === '' || value === null || value === undefined || !Number.isFinite(seconds)) {
        return { seconds: DEFAULT_INTERVAL_S, valid: false };
    }
    if (seconds < MIN_INTERVAL_S || seconds > MAX_INTERVAL_S) {
        return { seconds: DEFAULT_INTERVAL_S, valid: false };
    }
    return { seconds, valid: true };
}

/**
 * Human readable explanation of an HTTP error answer of the inexogy API.
 *
 * @param {number} status HTTP status code
 * @param {string} [body] response text (shortened to 200 characters)
 * @returns {string} log message
 */
function describeHttpError(status, body) {
    let hint;
    if (status === 401 || status === 403) {
        hint = 'access denied, check e-mail address and password of your inexogy account';
    } else if (status === 429) {
        hint =
            'too many requests, inexogy allows only one connection per IP address (other instance or API client on the same network?)';
    } else if (status >= 500) {
        hint = 'inexogy API currently not available, will retry';
    } else {
        hint = 'unexpected answer of the inexogy API';
    }
    const text = shorten(body);
    return `HTTP ${status}: ${hint}${text ? ` (response: ${text})` : ''}`;
}

/**
 * @param {string} [text] text to shorten
 * @param {number} [max] max length
 * @returns {string} single line text with at most max characters
 */
function shorten(text, max = 200) {
    if (!text) {
        return '';
    }
    const line = String(text).replace(/\s+/g, ' ').trim();
    return line.length > max ? `${line.slice(0, max)}…` : line;
}

const RETRY_DELAYS_MIN = [1, 5, 15, 30];

/**
 * Delay before the next try of the meter discovery.
 *
 * @param {number} attempt number of failed attempts so far (0 = first failure)
 * @returns {number} delay in minutes (1, 5, 15, then 30)
 */
function retryDelayMinutes(attempt) {
    return RETRY_DELAYS_MIN[Math.min(Math.max(attempt, 0), RETRY_DELAYS_MIN.length - 1)];
}

module.exports = {
    retryDelayMinutes,
    describeHttpError,
    shorten,
    DEFAULT_INTERVAL_S,
    MIN_INTERVAL_S,
    MAX_INTERVAL_S,
    validateInterval,
};
