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
const { InexogyApi, isTimeout, REQUEST_TIMEOUT_MS } = require(`${__dirname}/lib/inexogyApi.js`);
const settings = { Username: '', Password: '', intervall: 30000 },
    warnMessages = {};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
let isConnected = false;
let timer = null;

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
            // Make a call to Discovergy API and get a list of all meters
            await this.doDiscovergyCall('meters', '');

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

    // Get all meters connected to Discovergy account
    async doDiscovergyCall(endpoint, urlencoded_parameters) {
        try {
            const response = await this.api.get(endpoint, urlencoded_parameters || undefined);

            if (response.ok) {
                // We got a response API is
                await this.setState('info.connection', true, true);
                isConnected = true;

                const body = await response.text();
                // Retrieve all meter objects from Discovergy API
                const objArray = JSON.parse(body);
                this.log.debug(JSON.stringify(objArray));

                // Run truth array off all meter

                for (const meters of Object.keys(objArray)) {
                    // Identify is meter is active and data should be retrieved
                    if (objArray[meters].firstMeasurementTime != -1) {
                        // Create device and info channel
                        this.log.debug(JSON.stringify(objArray[meters]));

                        // Create device only if not already created
                        const deviceId = objArray[meters]['serialNumber'];
                        const deviceCommon = {
                            name: objArray[meters]['name'] || objArray[meters]['serialNumber'],
                        };
                        const deviceNative = {
                            serialNumber: objArray[meters]['serialNumber'],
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
                        const channelId = `${objArray[meters]['serialNumber']}.info`;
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

                        // Create info channel for alle meter devices
                        for (const infoState in objArray[meters]) {
                            if (!stateAttr[infoState]) {
                                this.log.error(
                                    `State type : ${infoState} unknown, send this information to the developer ==> ${
                                        infoState
                                    } : ${JSON.stringify(objArray[meters][infoState])}`,
                                );
                            } else {
                                await this.doStateCreate(
                                    `${objArray[meters]['serialNumber']}.info.${infoState}`,
                                    infoState,
                                    objArray[meters][infoState],
                                );
                            }
                        }

                        // Exclude RLM meters, no values to receive
                        if (objArray[meters]['type'] !== 'RLM') {
                            this.allMeters[objArray[meters]['meterId']] = objArray[meters];
                        }
                    } else {
                        this.log.debug(
                            `Inactive meter detected, ignoring ${objArray[meters]['serialNumber']} | ${objArray[meters]['meterId']}`,
                        );
                    }
                }

                this.log.info('All meters associated to your account discovered, initialise meters');
                this.log.debug(`All meters : ${JSON.stringify(this.allMeters)}`);

                await this.dataPolling();

                this.log.info(`All meters initialized, polling data every ${settings.intervall / 1000} seconds`);
            } else {
                // error or non-200 status code
                this.log.error('Connection_Failed at meter indication run, check your credentials !');
                this.setState('info.connection', false, true);
            }
        } catch (_e) {
            if (isTimeout(_e)) {
                this.log.error(`[doDiscovergyCall] Request timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds`);
            } else {
                this.log.error(`[doDiscovergyCall] ${_e}`);
            }
        }
    }

    // Data polling timer, get read values for every meter (Last reading)
    async dataPolling() {
        // Loop on all meter and get data
        for (const serial in this.allMeters) {
            await this.doDiscovergyMeter(`last_reading`, serial, this.allMeters[serial].meterId);
        }

        // New data polling at intervall time
        if (timer) {
            this.clearTimeout(timer);
        }
        timer = this.setTimeout(() => {
            this.dataPolling();
        }, settings.intervall);
    }

    async doDiscovergyMeter(endpoint, urlencoded_parameters, meterId) {
        try {
            const stateName = this.allMeters[meterId].serialNumber;
            const response = await this.api.get(endpoint, { meterId });

            if (response.ok) {
                // we got a response
                const body = await response.text();

                try {
                    this.log.debug(`[doDiscovergyMeter] Data : ${JSON.stringify(body)}`);
                    const data = JSON.parse(body);

                    if (data.time) {
                        await this.doStateCreate(`${stateName}.timestamp`, 'timestamp', data.time);
                    }

                    for (const attributes in data) {
                        for (const values in data[attributes]) {
                            if (stateAttr[values] === undefined) {
                                this.log.error(
                                    `State type : ${values} unknown, send this information to the developer ==> ${values} : ${JSON.stringify(data[attributes][values])}`,
                                );
                            } else {
                                if (stateAttr[values].type !== undefined) {
                                    switch (values) {
                                        case 'power':
                                            if (data[attributes][values] > 0) {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_Consumption`,
                                                    'Power_Consumption',
                                                    data[attributes][values],
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_Delivery`,
                                                    'Power_Delivery',
                                                    0,
                                                );
                                            } else {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_Delivery`,
                                                    'Power_Delivery',
                                                    Math.abs(data[attributes][values]),
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_Consumption`,
                                                    'Power_Consumption',
                                                    0,
                                                );
                                            }

                                            break;

                                        case 'power1':
                                            if (data[attributes][values] > 0) {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T1_Consumption`,
                                                    'Power_T1_Consumption',
                                                    data[attributes][values],
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T1_Delivery`,
                                                    'Power_T1_Delivery',
                                                    0,
                                                );
                                            } else {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T1_Delivery`,
                                                    'Power_T1_Delivery',
                                                    Math.abs(data[attributes][values]),
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T1_Consumption`,
                                                    'Power_T1_Consumption',
                                                    0,
                                                );
                                            }

                                            break;

                                        case 'power2':
                                            if (data[attributes][values] > 0) {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T2_Consumption`,
                                                    'Power_T2_Consumption',
                                                    data[attributes][values],
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T2_Delivery`,
                                                    'Power_T2_Delivery',
                                                    0,
                                                );
                                            } else {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T2_Delivery`,
                                                    'Power_T2_Delivery',
                                                    Math.abs(data[attributes][values]),
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T2_Consumption`,
                                                    'Power_T2_Consumption',
                                                    0,
                                                );
                                            }

                                            break;

                                        case 'power3':
                                            if (data[attributes][values] > 0) {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T3_Consumption`,
                                                    'Power_T3_Consumption',
                                                    data[attributes][values],
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T3_Delivery`,
                                                    'Power_T3_Delivery',
                                                    0,
                                                );
                                            } else {
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T3_Delivery`,
                                                    'Power_T3_Delivery',
                                                    Math.abs(data[attributes][values]),
                                                );
                                                await this.doStateCreate(
                                                    `${stateName}.Power_T3_Consumption`,
                                                    'Power_T3_Consumption',
                                                    0,
                                                );
                                            }

                                            break;

                                        default:
                                            await this.doStateCreate(
                                                `${stateName}.${values}`,
                                                values,
                                                data[attributes][values],
                                            );
                                    }
                                }
                            }
                        }
                    }
                } catch {
                    this.log.error(`[doDiscovergyMeter Response] Error retrieving information for : ${meterId}`);
                    this.setState('info.connection', false, true);
                    isConnected = false;
                }

                this.setState('info.connection', true, true);
                isConnected = true;
            } else {
                // error or non-200 status code
                this.log.error(`[doDiscovergyMeter] Error retrieving information for : ${meterId}`);
                this.setState('info.connection', false, true);
                isConnected = false;
            }
        } catch (error) {
            if (isTimeout(error)) {
                this.log.error(`[doDiscovergyMeter] Request timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds`);
            } else {
                this.log.error(`[doDiscovergyMeter] ${error}`);
            }
            this.setState('info.connection', false, true);
            isConnected = false;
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
