import { I18n } from '@iobroker/gui-components';
import type { AdminConnection } from '@iobroker/socket-client';

export type MeterStatus = 'ok' | 'error' | 'outdated' | 'removed' | 'waiting';

export interface Meter {
    serialNumber: string;
    name: string;
    type: string;
    measurementType: string;
    status: MeterStatus;
    readingTs: number | null;
    /** W, consumption positive, feed-in negative */
    power: number | null;
    /** kWh */
    energy: number | null;
    /** kWh */
    energyOut: number | null;
    /** raw value of gas and water meters */
    volume?: number | null;
    volumeUnit?: string;
}

export interface Overview {
    ok: boolean;
    connected: boolean;
    authMode: 'oauth2' | 'basic' | 'none';
    interval: number;
    lastPollAt: number | null;
    lastError: { context: string; code: string; message: string; ts: number } | null;
    meters: Meter[];
}

export interface Api {
    socket: AdminConnection;
    instance: number;
    adapterName: string;
    themeType: string;
    theme: any;
}

export function instanceId(api: Api): string {
    return `${api.adapterName}.${api.instance}`;
}

export async function send<T>(api: Api, command: string, message: Record<string, any> = {}): Promise<T> {
    return api.socket.sendTo(instanceId(api), command, message);
}

/**
 * Translate a key of src/i18n with %s placeholders
 *
 * @param key
 * @param args
 */
export function t(key: string, ...args: (string | number)[]): string {
    return I18n.t(key, ...args);
}

export function locale(): string {
    const lang = I18n.getLanguage();
    return lang === 'en' ? 'en-GB' : lang === 'zh-cn' ? 'zh-CN' : lang;
}

/**
 * Number in the language of the admin, "–" if unknown
 *
 * @param value
 * @param decimals
 */
export function nf(value: number | null | undefined, decimals = 1): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
        return '–';
    }
    return value.toLocaleString(locale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function ago(ts: number | null | undefined): string {
    if (!ts) {
        return t('dg_never');
    }
    const minutes = Math.round((Date.now() - ts) / 60000);
    if (minutes < 1) {
        return t('dg_justNow');
    }
    if (minutes < 60) {
        return t('dg_minutesAgo', minutes);
    }
    const hours = Math.round(minutes / 60);
    if (hours < 48) {
        return t('dg_hoursAgo', hours);
    }
    return t('dg_daysAgo', Math.round(hours / 24));
}

/**
 * Text of an error code of the adapter, else its message
 *
 * @param code
 * @param message
 */
export function errorText(code: string, message?: string): string {
    const key = `dg_err_${code}`;
    const text = t(key);
    return text === key ? message || code : text;
}
