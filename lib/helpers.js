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

module.exports = {
    DEFAULT_INTERVAL_S,
    MIN_INTERVAL_S,
    MAX_INTERVAL_S,
    validateInterval,
};
