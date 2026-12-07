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

/**
 * Decide which properties of an existing object the adapter has to write (see ensureObject in main.js).
 * A property is written only if the adapter default changed since the last write (stored in
 * native.adapterDefaults). Objects of older versions without adapterDefaults get all differing properties once.
 * common.type is always corrected, otherwise js-controller warns on every write.
 *
 * @param {{common?: Record<string, unknown>, native?: Record<string, unknown>}} obj existing object
 * @param {Record<string, unknown>} defaults common properties the adapter wants to set
 * @param {Record<string, unknown>} [native] additional native properties
 * @returns {{common: Record<string, unknown>, native: Record<string, unknown>} | null} update for extendObject, or null
 */
function objectUpdate(obj, defaults, native = {}) {
    const objCommon = obj.common || {};
    const objNative = obj.native || {};
    const previous = /** @type {Record<string, unknown> | undefined} */ (objNative.adapterDefaults);
    /** @type {Record<string, unknown>} */
    const changes = {};
    for (const key of Object.keys(defaults)) {
        const wanted = JSON.stringify(defaults[key]);
        const current = JSON.stringify(objCommon[key]);
        const changedDefault = previous ? JSON.stringify(previous[key]) !== wanted : current !== wanted;
        if ((changedDefault || key === 'type') && current !== wanted) {
            changes[key] = defaults[key];
        }
    }
    const nativeChanged = Object.keys(native).some(
        key => JSON.stringify(objNative[key]) !== JSON.stringify(native[key]),
    );
    if (Object.keys(changes).length === 0 && !nativeChanged && JSON.stringify(previous) === JSON.stringify(defaults)) {
        return null;
    }
    return { common: changes, native: { ...native, adapterDefaults: defaults } };
}

const DEFAULT_KWH_SCALING_FACTOR = 10000000000;

/**
 * Divisor for energy values of a meter.
 *
 * @param {unknown} kWhScalingFactor kWhScalingFactor of the /meters answer
 * @returns {number} kWhScalingFactor if it is a positive number, otherwise 10^10
 */
function energyDivisor(kWhScalingFactor) {
    const factor = Number(kWhScalingFactor);
    return Number.isFinite(factor) && factor > 0 ? factor : DEFAULT_KWH_SCALING_FACTOR;
}

/**
 * Meter readings must not decrease. A lower value (e.g. 0 after a disturbance at inexogy) is ignored.
 *
 * @param {number | undefined} previous last written meter reading (undefined: nothing to compare)
 * @param {number} value new meter reading
 * @returns {boolean} true if the new value has to be ignored
 */
function isDecreasingReading(previous, value) {
    return typeof previous === 'number' && Number.isFinite(previous) && value < previous;
}

const OUTDATED_DAYS = 30;

/**
 * A meter is outdated if its last measurement is older than 30 days.
 *
 * @param {unknown} lastMeasurementTime lastMeasurementTime of the /meters answer (ms, -1 = never)
 * @param {number} now current time in ms
 * @returns {boolean} true if the meter should not be polled
 */
function isOutdatedMeter(lastMeasurementTime, now) {
    const last = Number(lastMeasurementTime);
    if (!Number.isFinite(last) || last <= 0) {
        return false;
    }
    return now - last > OUTDATED_DAYS * 24 * 3600 * 1000;
}

/**
 * Status of a meter on the overview page of the admin.
 *
 * @param {object} meter what the adapter knows about the meter
 * @param {boolean} meter.listed meter is in the meter list of the inexogy account
 * @param {boolean} meter.outdated no measurement for 30 days (not polled)
 * @param {string} [meter.result] result of the last request: ok, error or rateLimited
 * @param {number | null} [meter.readingTs] time of the last reading in ms
 * @returns {'ok' | 'error' | 'outdated' | 'removed' | 'waiting'} status
 */
function meterStatus(meter) {
    if (!meter.listed) {
        return 'removed';
    }
    if (meter.outdated) {
        return 'outdated';
    }
    if (meter.result === 'error' || meter.result === 'rateLimited') {
        return 'error';
    }
    return meter.readingTs ? 'ok' : 'waiting';
}

module.exports = {
    meterStatus,
    OUTDATED_DAYS,
    isOutdatedMeter,
    isDecreasingReading,
    DEFAULT_KWH_SCALING_FACTOR,
    energyDivisor,
    objectUpdate,
    retryDelayMinutes,
    describeHttpError,
    shorten,
    DEFAULT_INTERVAL_S,
    MIN_INTERVAL_S,
    MAX_INTERVAL_S,
    validateInterval,
};
