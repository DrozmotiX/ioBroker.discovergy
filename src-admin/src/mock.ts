// Simulated adapter answers for the preview (src/index.tsx). Not part of the build for the admin.
import type { Overview } from './api';

const now = Date.now();

export function mockOverview(options: { empty?: boolean; error?: boolean; basic?: boolean }): Overview {
    return {
        ok: true,
        connected: !options.error,
        authMode: options.basic ? 'basic' : 'oauth2',
        interval: 30,
        lastPollAt: now - 20_000,
        lastError: options.error
            ? { context: 'meter discovery', code: 'auth', message: 'HTTP 401: access denied', ts: now - 120_000 }
            : null,
        meters: options.empty
            ? []
            : [
                  {
                      serialNumber: '10000001',
                      name: 'Hausanschluss',
                      type: 'EASYMETER',
                      measurementType: 'ELECTRICITY',
                      status: 'ok',
                      readingTs: now - 25_000,
                      power: -1840,
                      energy: 12873.4,
                      energyOut: 4521.9,
                  },
                  {
                      serialNumber: '10000002',
                      name: 'Wärmepumpe',
                      type: 'EMH',
                      measurementType: 'ELECTRICITY',
                      status: options.error ? 'error' : 'ok',
                      readingTs: now - 28_000,
                      power: 2310,
                      energy: 6120.2,
                      energyOut: 0,
                  },
                  {
                      serialNumber: '10000003',
                      name: '',
                      type: 'EASYMETER',
                      measurementType: 'ELECTRICITY',
                      status: 'outdated',
                      readingTs: now - 40 * 86_400_000,
                      power: null,
                      energy: 310.5,
                      energyOut: null,
                  },
                  {
                      serialNumber: '10000004',
                      name: '10000004',
                      type: 'GAS',
                      measurementType: 'GAS',
                      status: 'ok',
                      readingTs: now - 600_000,
                      power: null,
                      energy: null,
                      energyOut: null,
                      volume: 1834.512,
                      volumeUnit: 'm3',
                  },
              ],
    };
}

export function createMockSocket(options: { alive: boolean; empty?: boolean; error?: boolean; basic?: boolean }): any {
    return {
        getState: () => Promise.resolve({ val: options.alive }),
        subscribeState: async () => {},
        unsubscribeState: () => {},
        extendObject: async () => {},
        sendTo: (_instance: string, command: string) =>
            Promise.resolve(command === 'getOverview' ? mockOverview(options) : { error: 'unknownCommand' }),
    };
}
