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
const { InexogyApi, ApiError, isTimeout, errorCode, REQUEST_TIMEOUT_MS } = require(`${__dirname}/lib/inexogyApi.js`);
const settings = { Username: '', Password: '', intervall: 30000 };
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
        this.outdatedLogged = new Set();
        this.unknownFields = new Set();
        this.lastReadings = {};
        this.decreaseWarned = new Set();
        this.unknownFieldsSummarized = false;
        this.createdObjectsDetails = {}; // Track created devices and channels
        // shown on the overview page of the admin (message getOverview)
        this.meterList = [];
        this.status = { lastPollAt: null, lastError: null, meters: {} };
        this.on('ready', this.onReady.bind(this));
        this.on('message', this.onMessage.bind(this));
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
            this.api = new InexogyApi({ username: settings.Username, password: settings.Password, log: this.log });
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
     * Report a field of the inexogy API that has no definition in lib/stateAttr.js:
     * one warning per field and start, Sentry report with the field name (without value).
     *
     * @param {string} field field name
     * @param {unknown} value value as received (only logged locally)
     */
    reportUnknownField(field, value) {
        if (this.unknownFields.has(field)) {
            return;
        }
        this.unknownFields.add(field);
        this.log.warn(
            `Field "${field}" of the inexogy API is not yet known to this adapter, stored as raw value without unit (value: ${JSON.stringify(value)}). Please report it in a GitHub issue`,
        );
        this.sendSentry(`Unknown inexogy field: ${field}`);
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
        this.status.lastError = {
            context,
            code: errorCode(error),
            message: error instanceof Error ? error.message : String(error),
            ts: Date.now(),
        };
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
        this.meterList = Object.values(meters);
        const known = new Set(Object.keys(this.allMeters));
        this.allMeters = {};
        for (const meter of Object.values(meters)) {
            try {
                await this.initMeter(meter);
            } catch (error) {
                this.log.error(`[meter ${meter && meter.serialNumber}] Could not update objects: ${error}`);
            }
        }
        await this.markRemovedMeters(Object.values(meters));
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
                status: error instanceof ApiError ? error.status : undefined,
            };
        }

        this.log.debug(JSON.stringify(meters));
        this.meterList = Object.values(meters);

        for (const meter of Object.values(meters)) {
            try {
                await this.initMeter(meter);
            } catch (error) {
                // one broken meter must not block the others
                this.log.error(`[meter ${meter && meter.serialNumber}] Could not create objects: ${error}`);
            }
        }

        await this.markRemovedMeters(Object.values(meters));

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

        // Device and info channel, written only if the adapter defaults changed
        await this.ensureObject(
            meter.serialNumber,
            'device',
            { name: meter.name || meter.serialNumber },
            {
                serialNumber: meter.serialNumber,
            },
        );
        await this.ensureObject(`${meter.serialNumber}.info`, 'channel', { name: 'info' });

        // Create info states for the meter
        for (const infoState in meter) {
            if (!stateAttr[infoState]) {
                this.reportUnknownField(infoState, meter[infoState]);
            }
            await this.doStateCreate(`${meter.serialNumber}.info.${infoState}`, infoState, meter[infoState]);
        }

        // Skip meters without measurement for 30 days (e.g. removed meters that are still in the account)
        if (helpers.isOutdatedMeter(meter.lastMeasurementTime, Date.now())) {
            await this.setOutdated(meter.serialNumber, true);
            if (!this.outdatedLogged.has(meter.serialNumber)) {
                this.outdatedLogged.add(meter.serialNumber);
                this.log.info(
                    `Meter ${meter.serialNumber} has no measurement for more than ${helpers.OUTDATED_DAYS} days, not polled (marked in info.outdated)`,
                );
            }
            return;
        }
        await this.setOutdated(meter.serialNumber, false);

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
        this.status.lastPollAt = Date.now();
        if (allOk) {
            this.status.lastError = null;
        }

        if (!this.unknownFieldsSummarized) {
            // one summary line after the first round
            this.unknownFieldsSummarized = true;
            if (this.unknownFields.size > 0) {
                this.log.info(
                    `Fields not yet known to this adapter (stored as raw values): ${[...this.unknownFields].join(', ')}`,
                );
            }
        }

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
            if (error instanceof ApiError && error.status === 429) {
                this.status.meters[stateName] = { ...this.status.meters[stateName], result: 'rateLimited' };
                return 'rateLimited';
            }
            this.logApiError(`meter ${stateName}`, error);
            this.status.meters[stateName] = { ...this.status.meters[stateName], result: 'error' };
            return 'error';
        }

        try {
            await this.writeReading(meter, data);
            this.status.meters[stateName] = { result: 'ok', readingTs: data && data.time ? data.time : Date.now() };
            return 'ok';
        } catch (error) {
            this.log.error(`[meter ${stateName}] Error processing values: ${error}`);
            this.status.meters[stateName] = { ...this.status.meters[stateName], result: 'error' };
            return 'error';
        }
    }

    /**
     * Write the values of one /last_reading answer.
     *
     * @param {Record<string, any>} meter meter object of the /meters endpoint
     * @param {{time?: number, values?: Record<string, number>}} data answer of /last_reading
     */
    async writeReading(meter, data) {
        const stateName = meter.serialNumber;
        // energy values are divided by the kWhScalingFactor of the meter (see API documentation of /last_reading)
        const energyDivisor = helpers.energyDivisor(meter.kWhScalingFactor);
        if (data.time) {
            await this.doStateCreate(`${stateName}.timestamp`, 'timestamp', data.time);
        }

        const values = data.values || {};
        for (const field in values) {
            const value = values[field];
            if (stateAttr[field] === undefined) {
                // store the raw value, so nothing gets lost until the field is defined
                this.reportUnknownField(field, value);
                await this.doStateCreate(`${stateName}.${field}`, field, value);
                continue;
            }
            const split = POWER_SPLIT[field];
            if (field === 'power') {
                // total power with sign: consumption positive, feed-in negative
                await this.doStateCreate(`${stateName}.Power`, 'Power', value);
            }
            if (split) {
                // Split power into positive consumption and delivery values
                await this.doStateCreate(`${stateName}.${split.consumption}`, split.consumption, value > 0 ? value : 0);
                await this.doStateCreate(
                    `${stateName}.${split.delivery}`,
                    split.delivery,
                    value > 0 ? 0 : Math.abs(value),
                );
            } else {
                await this.doStateCreate(`${stateName}.${field}`, field, value, energyDivisor);
            }
        }
    }

    /**
     * Create or update a state object and write the value.
     *
     * @param {string} stateName state ID without namespace
     * @param {string} name field name (key in lib/stateAttr.js)
     * @param {any} value raw value of the API
     * @param {number} [energyDivisor] kWhScalingFactor of the meter for energy values
     */
    async doStateCreate(stateName, name, value, energyDivisor) {
        // Strinfnify value if needed

        if (typeof value === 'object') {
            value = JSON.stringify(value);
        }

        // Details from the state definitions; unknown fields get a generic raw value state
        const common = {};
        common.name = stateAttr[name] !== undefined ? stateAttr[name].name || name : `${name} (raw, not yet supported)`;
        common.type = typeof value;
        common.role = stateAttr[name] !== undefined ? stateAttr[name].role || 'state' : 'state';
        common.read = true;
        common.unit = stateAttr[name] !== undefined ? stateAttr[name].unit || '' : '';
        common.write = stateAttr[name] !== undefined ? stateAttr[name].write || false : false;

        const attr = stateAttr[name];
        let factor = attr && attr.factor;
        const native = {};
        if (attr && attr.scaling === 'kWh' && energyDivisor) {
            factor = energyDivisor;
            // remember the divisor, a later change of the factor must not look like a decreasing meter reading
            native.kWhScalingFactor = energyDivisor;
        }

        const isMeterReading = !!attr && attr.scaling === 'kWh' && attr.unit === 'kWh' && typeof value === 'number';
        if (isMeterReading && !(stateName in this.lastReadings)) {
            // first value after start: compare with the stored value, but only if it was calculated with the same divisor
            this.lastReadings[stateName] = await this.storedReading(stateName, factor);
        }

        await this.ensureObject(stateName, 'state', common, native);

        if (isMeterReading) {
            const reading = value / factor;
            if (helpers.isDecreasingReading(this.lastReadings[stateName], reading)) {
                if (!this.decreaseWarned.has(stateName)) {
                    this.decreaseWarned.add(stateName);
                    this.log.warn(
                        `Meter reading ${stateName} decreased from ${this.lastReadings[stateName]} to ${reading} kWh, value ignored (further lower values of this state are ignored without message)`,
                    );
                }
                return;
            }
            this.lastReadings[stateName] = reading;
        }

        // Handle calculation factor and set state
        if (!factor || typeof value !== 'number') {
            this.setState(stateName, { val: value, ack: true });
        } else {
            this.setState(stateName, { val: value / factor, ack: true });
        }
    }

    /**
     * Write info.outdated of a meter folder.
     *
     * @param {string} serialNumber meter folder
     * @param {boolean} outdated true if the meter is not polled anymore
     */
    async setOutdated(serialNumber, outdated) {
        await this.doStateCreate(`${serialNumber}.info.outdated`, 'outdated', outdated);
    }

    /**
     * Mark meter folders that are no longer in the meter list as outdated. Nothing is deleted.
     *
     * @param {Record<string, any>[]} meters answer of /meters
     */
    async markRemovedMeters(meters) {
        const listed = new Set(meters.map(meter => meter && meter.serialNumber));
        const devices = await this.getDevicesAsync();
        for (const device of devices) {
            const serialNumber = device._id.split('.').pop();
            if (serialNumber && !listed.has(serialNumber)) {
                if (!this.outdatedLogged.has(serialNumber)) {
                    this.outdatedLogged.add(serialNumber);
                    this.log.info(
                        `Meter ${serialNumber} is no longer in your inexogy account, marked in info.outdated (delete the folder manually if you do not need it anymore)`,
                    );
                }
                await this.setOutdated(serialNumber, true);
            }
        }
    }

    /**
     * Stored meter reading of a state, if it was calculated with the same divisor.
     *
     * @param {string} stateName state ID without namespace
     * @param {number} divisor divisor used now
     * @returns {Promise<number | undefined>} stored value or undefined if not comparable
     */
    async storedReading(stateName, divisor) {
        const obj = await this.getObjectAsync(stateName);
        if (!obj) {
            return undefined;
        }
        // objects of versions before 0.9.0 have no stored divisor, they always used 10^10
        const storedDivisor = (obj.native && obj.native.kWhScalingFactor) || helpers.DEFAULT_KWH_SCALING_FACTOR;
        if (storedDivisor !== divisor) {
            return undefined;
        }
        const state = await this.getStateAsync(stateName);
        return state && typeof state.val === 'number' ? state.val : undefined;
    }

    /**
     * Create an object or update it, without overwriting changes made by the user.
     *
     * The adapter keeps the defaults it wrote last in native.adapterDefaults. A property is only written
     * if the adapter default changed since then (or, for objects of older versions, if it differs).
     * Changes of the user (name, role, unit, write flag ...) therefore stay.
     *
     * @param {string} id object ID without namespace
     * @param {'device' | 'channel' | 'state'} type object type
     * @param {Record<string, any>} defaults common properties the adapter wants to set
     * @param {Record<string, any>} [native] additional native properties
     */
    async ensureObject(id, type, defaults, native = {}) {
        const signature = JSON.stringify({ defaults, native });
        if (this.createdObjectsDetails[id] === signature) {
            return;
        }

        const obj = await this.getObjectAsync(id);
        if (!obj) {
            await this.setObjectAsync(id, {
                type,
                common: { ...defaults },
                native: { ...native, adapterDefaults: defaults },
            });
        } else {
            const update = helpers.objectUpdate(obj, defaults, native);
            if (update) {
                this.log.debug(`Object attributes updated: ${id} ${JSON.stringify(update.common)}`);
                await this.extendObjectAsync(id, update);
            }
        }
        this.createdObjectsDetails[id] = signature;
    }

    /**
     * Messages of the admin page: overview of connection and meters, connection test.
     *
     * @param {ioBroker.Message} obj message
     */
    async onMessage(obj) {
        if (!obj || !obj.command || !obj.callback) {
            return;
        }
        let answer;
        try {
            if (obj.command === 'getOverview') {
                answer = await this.overview();
            } else if (obj.command === 'testConnection') {
                answer = await this.testConnection(obj.message || {});
            } else {
                answer = { error: 'unknownCommand' };
            }
        } catch (error) {
            answer = { ok: false, error: 'internal', message: String(error) };
        }
        this.sendTo(obj.from, obj.command, answer, obj.callback);
    }

    /**
     * Connection and meter status for the overview page of the admin.
     *
     * @returns {Promise<Record<string, any>>} overview
     */
    async overview() {
        const listed = new Map(this.meterList.filter(m => m && m.serialNumber).map(m => [m.serialNumber, m]));
        const devices = await this.getDevicesAsync();
        const serials = new Set([...listed.keys(), ...devices.map(d => d._id.split('.').pop())]);
        const meters = [];
        for (const serialNumber of serials) {
            if (!serialNumber) {
                continue;
            }
            const meter = listed.get(serialNumber);
            const device = devices.find(d => d._id.split('.').pop() === serialNumber);
            const outdatedState = await this.getStateAsync(`${serialNumber}.info.outdated`);
            const polled = this.status.meters[serialNumber] || {};
            const value = async id => {
                const state = await this.getStateAsync(`${serialNumber}.${id}`);
                return state && typeof state.val === 'number' ? state.val : null;
            };
            const timestamp = await this.getStateAsync(`${serialNumber}.timestamp`);
            const readingTs =
                polled.readingTs || (timestamp && typeof timestamp.val === 'number' ? timestamp.val : null);
            meters.push({
                serialNumber,
                name:
                    (meter && meter.name) ||
                    (device && typeof device.common.name === 'string' ? device.common.name : ''),
                type: meter ? meter.type || '' : '',
                measurementType: meter ? meter.measurementType || '' : '',
                status: helpers.meterStatus({
                    listed: !!meter || this.meterList.length === 0,
                    outdated: !!(outdatedState && outdatedState.val),
                    result: polled.result,
                    readingTs: polled.readingTs || null,
                }),
                readingTs,
                power: await value('Power'),
                energy: await value('energy'),
                energyOut: await value('energyOut'),
                // gas and water meters only deliver volume (raw value, unit of the state object)
                volume: await value('volume'),
                volumeUnit: await this.stateUnit(`${serialNumber}.volume`),
            });
        }
        meters.sort((a, b) => a.serialNumber.localeCompare(b.serialNumber));
        return {
            ok: true,
            connected: isConnected,
            authMode: this.api ? this.api.authMode() : 'none',
            interval: settings.intervall / 1000,
            lastPollAt: this.status.lastPollAt,
            lastError: this.status.lastError,
            meters,
        };
    }

    /**
     * Unit of a state object, for the overview page.
     *
     * @param {string} id state ID without namespace
     * @returns {Promise<string>} unit or empty string
     */
    async stateUnit(id) {
        const obj = await this.getObjectAsync(id);
        return obj && obj.common && typeof obj.common.unit === 'string' ? obj.common.unit : '';
    }

    /**
     * Test the credentials entered in the admin (not yet saved) with one request of the meter list.
     *
     * @param {Record<string, any>} message Username and Password of the admin form
     * @returns {Promise<Record<string, any>>} answer for the sendTo button of jsonConfig
     */
    async testConnection(message) {
        const username = String(message.Username || '').trim();
        const password = String(message.Password || '').trim();
        if (!username || !password) {
            return { error: 'missing' };
        }
        const api = new InexogyApi({ username, password, log: this.log });
        try {
            const meters = Object.values(await api.get('meters'));
            return {
                result: api.authMode() === 'basic' ? 'okBasic' : 'ok',
                args: [String(meters.length)],
            };
        } catch (error) {
            const code = errorCode(error);
            return { error: code, args: [error instanceof Error ? error.message : String(error)] };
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
                    const sentry = sentryInstance.getSentryObject();
                    if (sentry) {
                        this.log.debug(`[Sentry] reported: ${msg}`);
                        if (typeof sentry.captureMessage === 'function') {
                            sentry.captureMessage(msg, 'warning');
                        } else {
                            sentry.captureException(new Error(msg));
                        }
                    }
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
