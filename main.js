'use strict';

/*
 * Created with @iobroker/create-adapter v1.16.0
 */

// The adapter-core module gives you access to the core ioBroker functions
// you need to create an adapter
const utils = require('@iobroker/adapter-core');
// Native fetch is available in Node.js 18+
const stateAttr = require(`${__dirname}/lib/stateAttr.js`);
const helpers = require(`${__dirname}/lib/helpers.js`);
const { InexogyApi, ApiError, isTimeout, REQUEST_TIMEOUT_MS } = require(`${__dirname}/lib/inexogyApi.js`);
const settings = { Username: '', Password: '', intervall: 30000 },
    warnMessages = {};
let isConnected = false;
let timer = null;
let discoveryTimer = null;
let meterRefreshTimer = null;
const METER_REFRESH_MS = 3600000; // re-read the meter list every hour
let discoveryAttempt = 0;

// power fields that are split into a positive consumption and delivery state
const POWER_SPLIT = {
    power: { consumption: 'Power_Consumption', delivery: 'Power_Delivery' },
    // power1..3 are the phases L1..L3; the IDs keep the historical name "T" (tariff) for compatibility
    power1: { consumption: 'Power_T1_Consumption', delivery: 'Power_T1_Delivery' },
    power2: { consumption: 'Power_T2_Consumption', delivery: 'Power_T2_Delivery' },
    power3: { consumption: 'Power_T3_Consumption', delivery: 'Power_T3_Delivery' },
};

const disableSentry = false; // Ensure to set to true during development !

class Discovergy extends utils.Adapter {
    /**
     * @param {Partial<ioBroker.AdapterOptions>} [options]
     */
    constructor(options) {
        // @ts-expect-error - Parent property exists but not typed in adapter options
        super({
            ...options,
            name: 'discovergy',
        });
        this.allMeters = {};
        this.meterRefreshDue = false;
        this.createdStatesDetails = {};
        this.createdObjectsDetails = {}; // Track created devices and channels
        this.on('ready', this.onReady.bind(this));
        this.on('unload', this.onUnload.bind(this));
    }

    /**
     * Is called when databases are connected and adapter received configuration.
     */
    async onReady() {
        // Load user settings
        settings.Username = String(this.config.Username || '').trim();
        settings.Password = String(this.config.Password || '').trim();
        const interval = helpers.validateInterval(this.config.intervall);
        if (!interval.valid) {
            this.log.warn(
                `Polling interval "${this.config.intervall}" is invalid (allowed ${helpers.MIN_INTERVAL_S} to ${helpers.MAX_INTERVAL_S} seconds), using ${interval.seconds} seconds`,
            );
        }
        settings.intervall = 1000 * interval.seconds;

        this.setState('info.connection', false, true);
        isConnected = false;

        this.log.info('Discovergy Adapter startet, trying to discover meters associated with your account');

        //ToDo: Change to lib
        // Check if credentials are not empty and decrypt stored password
        if (settings.Username !== '' && settings.Password !== '') {
            this.api = new InexogyApi({ username: settings.Username, password: settings.Password });
            // Make a call to Discovergy API and get a list of all meters, retry if it fails
            await this.startDiscovery();

            // });
        } else {
            this.log.error(
                'E-mail address or password of your inexogy account missing in the instance settings, adapter stopped',
            );
            const exitCode = (utils.EXIT_CODES && utils.EXIT_CODES.ADAPTER_REQUESTED_TERMINATION) || 11;
            if (typeof this.terminate === 'function') {
                this.terminate('credentials missing', exitCode);
            } else {
                process.exit(exitCode);
            }
        }
    }

    /**
     * Set info.connection, only written when the value changes.
     *
     * @param {boolean} connected true if the last polling round was successful for all meters
     */
    setConnected(connected) {
        if (connected !== isConnected) {
            isConnected = connected;
            this.setState('info.connection', connected, true);
        }
    }

    /**
     * Log an error of an API call with HTTP status, timeout or network error.
     *
     * @param {string} context what was requested, e.g. "meter discovery" or "meter 1ESY…"
     * @param {any} error error thrown by the API client
     */
    logApiError(context, error) {
        if (error instanceof ApiError) {
            this.log.error(`[${context}] ${error.message}`);
        } else if (isTimeout(error)) {
            this.log.error(`[${context}] Request timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds`);
        } else if (error instanceof SyntaxError) {
            this.log.error(`[${context}] Invalid answer of the inexogy API: ${error.message}`);
        } else {
            this.log.error(`[${context}] ${error}`);
        }
    }

    /**
     * Run the meter discovery; if it fails, retry with increasing delay (1, 5, 15, 30 minutes, then every 30 minutes).
     */
    async startDiscovery() {
        discoveryTimer = null;
        const result = await this.discoverMeters();
        if (result.ok) {
            discoveryAttempt = 0;
            this.scheduleMeterRefresh();
            return;
        }
        let delayMinutes = helpers.retryDelayMinutes(discoveryAttempt);
        if (result.status === 401 || result.status === 403) {
            // wrong credentials will not heal by themselves, do not hammer the API
            delayMinutes = Math.max(delayMinutes, 30);
        }
        discoveryAttempt++;
        this.log.warn(`Meter discovery failed, next try in ${delayMinutes} minute(s)`);
        discoveryTimer = this.setTimeout(() => this.startDiscovery(), delayMinutes * 60000);
    }

    /**
     * Re-read the meter list every hour: new meters, updated info states, removed meters.
     */
    scheduleMeterRefresh() {
        if (meterRefreshTimer) {
            this.clearTimeout(meterRefreshTimer);
        }
        meterRefreshTimer = this.setTimeout(async () => {
            meterRefreshTimer = null;
            if (timer) {
                // polling is running: refresh at the start of the next round, never two requests at the same time
                this.meterRefreshDue = true;
            } else {
                await this.refreshMeters();
            }
            this.scheduleMeterRefresh();
        }, METER_REFRESH_MS);
    }

    /**
     * Read the meter list again and update objects and the list of polled meters.
     * Polling continues with the old list if the request fails.
     */
    async refreshMeters() {
        let meters;
        try {
            meters = await this.api.get('meters');
        } catch (error) {
            this.logApiError('meter list update', error);
            return;
        }
        const known = new Set(Object.keys(this.allMeters));
        this.allMeters = {};
        for (const meter of Object.values(meters)) {
            try {
                await this.initMeter(meter);
            } catch (error) {
                this.log.error(`[meter ${meter && meter.serialNumber}] Could not update objects: ${error}`);
            }
        }
        for (const meterId of Object.keys(this.allMeters)) {
            if (!known.has(meterId)) {
                this.log.info(`New meter ${this.allMeters[meterId].serialNumber} found, polling started`);
            }
        }
        if (!timer && Object.keys(this.allMeters).length > 0) {
            // no meter was active before, start polling now
            this.log.info(`Polling data every ${settings.intervall / 1000} seconds`);
            await this.dataPolling();
        }
    }

    /**
     * Get all meters connected to the inexogy account, create their objects and start polling.
     *
     * @returns {Promise<{ok: boolean, status?: number}>} whether the meter list could be read
     */
    async discoverMeters() {
        let meters;
        try {
            meters = await this.api.get('meters');
        } catch (error) {
            this.logApiError('meter discovery', error);
            this.setConnected(false);
            return {
                ok: false,
                status: error instanceof ApiError ? /** @type {ApiError} */ (error).status : undefined,
            };
        }

        this.log.debug(JSON.stringify(meters));

        for (const meter of Object.values(meters)) {
            try {
                await this.initMeter(meter);
            } catch (error) {
                // one broken meter must not block the others
                this.log.error(`[meter ${meter && meter.serialNumber}] Could not create objects: ${error}`);
            }
        }

        this.log.info('All meters associated to your account discovered, initialise meters');
        this.log.debug(`All meters : ${JSON.stringify(this.allMeters)}`);

        if (Object.keys(this.allMeters).length === 0) {
            this.log.warn('No active meter found in your inexogy account, nothing to poll');
            // the API is reachable and the credentials are fine
            this.setConnected(true);
            return { ok: true };
        }

        await this.dataPolling();

        this.log.info(`All meters initialized, polling data every ${settings.intervall / 1000} seconds`);
        return { ok: true };
    }

    /**
     * Create device, info channel and info states of one meter and register it for polling.
     *
     * @param {Record<string, any>} meter meter object of the /meters endpoint
     */
    async initMeter(meter) {
        // Identify is meter is active and data should be retrieved
        if (meter.firstMeasurementTime == -1) {
            this.log.debug(`Inactive meter detected, ignoring ${meter.serialNumber}`);
            return;
        }
        this.log.debug(JSON.stringify(meter));

        // Create device only if not already created
        const deviceId = meter.serialNumber;
        const deviceCommon = {
            name: meter.name || meter.serialNumber,
        };
        const deviceNative = {
            serialNumber: meter.serialNumber,
        };

        // Always ensure device exists first
        await this.setObjectNotExistsAsync(deviceId, {
            type: 'device',
            common: deviceCommon,
            native: deviceNative,
        });

        // Check if device needs update by comparing with in-memory cache
        if (
            !this.createdObjectsDetails[deviceId] ||
            JSON.stringify(this.createdObjectsDetails[deviceId]) !==
                JSON.stringify({ common: deviceCommon, native: deviceNative })
        ) {
            // Device is new or has changes - update it
            await this.extendObjectAsync(deviceId, {
                type: 'device',
                common: deviceCommon,
                native: deviceNative,
            });
            this.createdObjectsDetails[deviceId] = { common: deviceCommon, native: deviceNative };
        }

        // Create info channel only if not already created
        const channelId = `${meter.serialNumber}.info`;
        const channelCommon = { name: 'info' };
        const channelNative = {};

        // Always ensure channel exists first
        await this.setObjectNotExistsAsync(channelId, {
            type: 'channel',
            common: channelCommon,
            native: channelNative,
        });

        // Check if channel needs update by comparing with in-memory cache
        if (
            !this.createdObjectsDetails[channelId] ||
            JSON.stringify(this.createdObjectsDetails[channelId]) !==
                JSON.stringify({ common: channelCommon, native: channelNative })
        ) {
            // Channel is new or has changes - update it
            await this.extendObjectAsync(channelId, {
                type: 'channel',
                common: channelCommon,
                native: channelNative,
            });
            this.createdObjectsDetails[channelId] = { common: channelCommon, native: channelNative };
        }

        // Create info states for the meter
        for (const infoState in meter) {
            if (!stateAttr[infoState]) {
                this.log.error(
                    `State type : ${infoState} unknown, send this information to the developer ==> ${
                        infoState
                    } : ${JSON.stringify(meter[infoState])}`,
                );
            } else {
                await this.doStateCreate(`${meter.serialNumber}.info.${infoState}`, infoState, meter[infoState]);
            }
        }

        // RLM meters are polled like all others: they deliver live values (checked with the inexogy demo account)
        this.allMeters[meter.meterId] = meter;
    }

    // Data polling timer, get read values for every meter (Last reading)
    async dataPolling() {
        // Loop on all meter and get data; info.connection is only true if every meter delivered data
        if (this.meterRefreshDue) {
            this.meterRefreshDue = false;
            await this.refreshMeters();
        }
        let allOk = true;
        for (const meter of Object.values(this.allMeters)) {
            const result = await this.pollMeter(meter);
            if (result !== 'ok') {
                allOk = false;
            }
            if (result === 'rateLimited') {
                // inexogy allows one connection per IP, further requests in this round would be rejected as well
                this.log.warn(
                    `Polling round aborted after HTTP 429 (too many requests), next try in ${settings.intervall / 1000} seconds`,
                );
                break;
            }
        }
        this.setConnected(allOk);

        // New data polling at intervall time
        if (timer) {
            this.clearTimeout(timer);
        }
        timer = this.setTimeout(() => {
            this.dataPolling();
        }, settings.intervall);
    }

    /**
     * Read the last values of one meter and write them to its states.
     *
     * @param {Record<string, any>} meter meter object of the /meters endpoint
     * @returns {Promise<'ok' | 'error' | 'rateLimited'>} result of the request
     */
    async pollMeter(meter) {
        const stateName = meter.serialNumber;
        let data;
        try {
            data = await this.api.get('last_reading', { meterId: meter.meterId });
            this.log.debug(`[doDiscovergyMeter] Data : ${JSON.stringify(data)}`);
        } catch (error) {
            if (error instanceof ApiError && /** @type {ApiError} */ (error).status === 429) {
                return 'rateLimited';
            }
            this.logApiError(`meter ${stateName}`, error);
            return 'error';
        }

        try {
            await this.writeReading(stateName, data);
            return 'ok';
        } catch (error) {
            this.log.error(`[meter ${stateName}] Error processing values: ${error}`);
            return 'error';
        }
    }

    /**
     * Write the values of one /last_reading answer.
     *
     * @param {string} stateName folder of the meter (serial number)
     * @param {{time?: number, values?: Record<string, number>}} data answer of /last_reading
     */
    async writeReading(stateName, data) {
        if (data.time) {
            await this.doStateCreate(`${stateName}.timestamp`, 'timestamp', data.time);
        }

        const values = data.values || {};
        for (const field in values) {
            const value = values[field];
            if (stateAttr[field] === undefined) {
                this.log.error(
                    `State type : ${field} unknown, send this information to the developer ==> ${field} : ${JSON.stringify(value)}`,
                );
                continue;
            }
            if (stateAttr[field].type === undefined) {
                continue;
            }
            const split = POWER_SPLIT[field];
            if (split) {
                // Split power into positive consumption and delivery values
                await this.doStateCreate(`${stateName}.${split.consumption}`, split.consumption, value > 0 ? value : 0);
                await this.doStateCreate(
                    `${stateName}.${split.delivery}`,
                    split.delivery,
                    value > 0 ? 0 : Math.abs(value),
                );
            } else {
                await this.doStateCreate(`${stateName}.${field}`, field, value);
            }
        }
    }

    async doStateCreate(stateName, name, value) {
        // Strinfnify value if needed

        if (typeof value === 'object') {
            value = JSON.stringify(value);
        }

        // Try to get details from state lib, if not use defaults. throw warning if states is not known in attribute list
        const common = {};
        if (!stateAttr[name]) {
            const warnMessage = `State attribute definition missing for ${name}`;
            if (warnMessages[name] !== warnMessage) {
                warnMessages[name] = warnMessage;
                console.warn(warnMessage);
                this.log.warn(warnMessage);

                // Send information to Sentry
                this.sendSentry(warnMessage);
            }
        }

        common.name = stateAttr[name] !== undefined ? stateAttr[name].name || name : name;
        common.type = typeof value;
        common.role = stateAttr[name] !== undefined ? stateAttr[name].role || 'state' : 'state';
        common.read = true;
        common.unit = stateAttr[name] !== undefined ? stateAttr[name].unit || '' : '';
        common.write = stateAttr[name] !== undefined ? stateAttr[name].write || false : false;

        // Always ensure state exists first
        await this.setObjectNotExistsAsync(stateName, {
            type: 'state',
            common,
        });

        // Check if state needs update by comparing with in-memory cache
        if (
            !this.createdStatesDetails[stateName] ||
            (this.createdStatesDetails[stateName] &&
                (common.name !== this.createdStatesDetails[stateName].name ||
                    common.type !== this.createdStatesDetails[stateName].type ||
                    common.role !== this.createdStatesDetails[stateName].role ||
                    common.read !== this.createdStatesDetails[stateName].read ||
                    common.unit !== this.createdStatesDetails[stateName].unit ||
                    common.write !== this.createdStatesDetails[stateName].write))
        ) {
            this.log.debug(`State attribute has changed: ${stateName}`);
            // State is new or has changes - update it
            await this.extendObjectAsync(stateName, {
                type: 'state',
                common,
            });
        }

        // Store current object definition to memory
        this.createdStatesDetails[stateName] = common;

        // Handle calculation factor and set state
        if (!stateAttr[name] || !stateAttr[name].factor) {
            this.setState(stateName, { val: value, ack: true });
        } else {
            const calcValue = value / stateAttr[name].factor;
            this.setState(stateName, { val: calcValue, ack: true });
        }
    }

    /**
     * Is called when adapter shuts down - callback has to be called under any circumstances!
     *
     * @param {() => void} callback
     */
    onUnload(callback) {
        try {
            this.setState('info.connection', false, true);
            this.log.info('cleaned everything up...');
            if (timer) {
                this.clearTimeout(timer);
                timer = null;
            }
            if (discoveryTimer) {
                this.clearTimeout(discoveryTimer);
                discoveryTimer = null;
            }
            if (meterRefreshTimer) {
                this.clearTimeout(meterRefreshTimer);
                meterRefreshTimer = null;
            }
            callback();
        } catch {
            callback();
        }
    }

    sendSentry(msg) {
        if (!disableSentry) {
            if (this.supportsFeature && this.supportsFeature('PLUGINS')) {
                const sentryInstance = this.getPluginInstance('sentry');
                if (sentryInstance) {
                    this.log.info(`[Error caught and sent to Sentry, thank you for collaborating!] error: ${msg}`);
                    sentryInstance.getSentryObject().captureException(msg);
                }
            }
        } else {
            this.log.error(`Sentry disabled, error caught : ${msg}`);
        }
    }
}

// @ts-expect-error parent is a valid property on module
if (module.parent) {
    // Export the constructor in compact mode
    /**
     * @param {Partial<ioBroker.AdapterOptions>} [options]
     */
    module.exports = options => new Discovergy(options);
} else {
    // otherwise start the instance directly
    new Discovergy();
}
