import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Divider, Skeleton, Typography } from '@mui/material';
import { CloudDone, CloudOff, Key, PlayArrow, PowerOff, Refresh } from '@mui/icons-material';

import { ago, errorText, nf, send, t, type Api, type Meter, type Overview } from './api';
import { Card, MeterAvatar, SectionTitle, StatusChip, tabular } from './ui';

export interface OverviewAppProps {
    api: Api;
}

function useAlive(api: Api): boolean | null {
    const [alive, setAlive] = useState<boolean | null>(null);
    useEffect(() => {
        const id = `system.adapter.${api.adapterName}.${api.instance}.alive`;
        const handler = (_id: string, state: ioBroker.State | null | undefined): void => setAlive(!!state?.val);
        void api.socket.getState(id).then(state => setAlive(!!state?.val));
        void api.socket.subscribeState(id, handler);
        return () => api.socket.unsubscribeState(id, handler);
    }, [api]);
    return alive;
}

function useOverview(
    api: Api,
    alive: boolean | null,
): { overview: Overview | null; error: string; loading: boolean; reload: () => Promise<void> } {
    const [overview, setOverview] = useState<Overview | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const reload = useCallback(async () => {
        try {
            const result = await send<Overview>(api, 'getOverview');
            if (!result || !result.ok) {
                throw new Error((result as any)?.message || 'no answer');
            }
            setOverview(result);
            setError('');
        } catch (e) {
            setError(String(e));
        } finally {
            setLoading(false);
        }
    }, [api]);
    useEffect(() => {
        if (alive === null) {
            return;
        }
        if (!alive) {
            setLoading(false);
            return;
        }
        setLoading(true);
        void reload();
        // live values while the page is open
        const timer = setInterval(() => void reload(), 15_000);
        return () => clearInterval(timer);
    }, [alive, reload]);
    return { overview, error, loading, reload };
}

function NotAliveBanner(props: { api: Api }): React.JSX.Element {
    return (
        <Alert
            severity="error"
            icon={<PowerOff />}
            sx={{ mb: 2 }}
            action={
                <Button
                    variant="contained"
                    color="error"
                    size="small"
                    startIcon={<PlayArrow />}
                    onClick={() =>
                        void props.api.socket.extendObject(
                            `system.adapter.${props.api.adapterName}.${props.api.instance}`,
                            { common: { enabled: true } },
                        )
                    }
                >
                    {t('dg_start')}
                </Button>
            }
        >
            <Typography sx={{ fontWeight: 500 }}>{t('dg_notRunning')}</Typography>
            {t('dg_notRunningText')}
        </Alert>
    );
}

function Field(props: { label: string; children: React.ReactNode }): React.JSX.Element {
    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{props.label}</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 500, ...tabular }}>{props.children}</Typography>
        </Box>
    );
}

function ConnectionCard(props: { overview: Overview }): React.JSX.Element {
    const { overview } = props;
    return (
        <Card sx={{ mb: 2 }}>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', mb: 1.5 }}>
                {overview.connected ? <CloudDone color="success" /> : <CloudOff color="error" />}
                <Typography sx={{ fontSize: 16, fontWeight: 500, flex: 1 }}>
                    {overview.connected ? t('dg_connected') : t('dg_notConnected')}
                </Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 2 }}>
                <Field label={t('dg_login')}>
                    <Box
                        component="span"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                    >
                        <Key sx={{ fontSize: 16 }} />
                        {t(`dg_auth_${overview.authMode}`)}
                    </Box>
                </Field>
                <Field label={t('dg_interval')}>{t('dg_seconds', overview.interval)}</Field>
                <Field label={t('dg_lastPoll')}>{ago(overview.lastPollAt)}</Field>
                <Field label={t('dg_meterCount')}>{overview.meters.length}</Field>
            </Box>
            {overview.authMode === 'basic' ? (
                <Alert
                    severity="info"
                    sx={{ mt: 2 }}
                >
                    {t('dg_basicHint')}
                </Alert>
            ) : null}
            {overview.lastError ? (
                <Alert
                    severity="error"
                    sx={{ mt: 2 }}
                >
                    <Typography sx={{ fontWeight: 500 }}>{errorText(overview.lastError.code)}</Typography>
                    <Typography variant="body2">
                        {t('dg_errorDetail', overview.lastError.context, ago(overview.lastError.ts))}
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{ fontFamily: 'monospace', mt: 0.5, wordBreak: 'break-word' }}
                    >
                        {overview.lastError.message}
                    </Typography>
                </Alert>
            ) : null}
        </Card>
    );
}

function PowerValue(props: { power: number | null }): React.JSX.Element {
    const { power } = props;
    const feedIn = power !== null && power < 0;
    return (
        <Box>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                {power === null ? t('dg_power') : feedIn ? t('dg_powerFeedIn') : t('dg_powerConsumption')}
            </Typography>
            <Typography sx={{ fontSize: 22, color: feedIn ? 'success.main' : undefined, ...tabular }}>
                {power === null ? '–' : `${nf(Math.abs(power), 0)} W`}
            </Typography>
        </Box>
    );
}

function MeterCard(props: { meter: Meter }): React.JSX.Element {
    const { meter } = props;
    // the API returns the serial number as name if the meter has no name in the inexogy portal
    const named = !!meter.name && meter.name !== meter.serialNumber;
    const volumeOnly =
        meter.energy === null && meter.energyOut === null && meter.volume !== null && meter.volume !== undefined;
    const subtitle = [meter.type, meter.measurementType, named ? meter.serialNumber : ''].filter(Boolean).join(' · ');
    return (
        <Card sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                <MeterAvatar />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                        sx={{
                            fontSize: 16,
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {named ? meter.name : meter.serialNumber}
                    </Typography>
                    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{subtitle}</Typography>
                </Box>
                <StatusChip status={meter.status} />
            </Box>
            {volumeOnly ? (
                <Field label={t('dg_volume')}>
                    {`${nf(meter.volume, 3)} ${(meter.volumeUnit || '').replace('m3', 'm³')}`.trim()}
                </Field>
            ) : (
                <>
                    <PowerValue power={meter.power} />
                    <Divider />
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
                        <Field label={t('dg_energy')}>
                            {meter.energy === null ? '–' : `${nf(meter.energy, 1)} kWh`}
                        </Field>
                        <Field label={t('dg_energyOut')}>
                            {meter.energyOut === null ? '–' : `${nf(meter.energyOut, 1)} kWh`}
                        </Field>
                    </Box>
                </>
            )}
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                {meter.status === 'outdated' || meter.status === 'removed'
                    ? t(`dg_hint_${meter.status}`)
                    : t('dg_lastReading', ago(meter.readingTs))}
            </Typography>
        </Card>
    );
}

function EmptyState(): React.JSX.Element {
    return (
        <Card sx={{ maxWidth: 560, mx: 'auto', textAlign: 'center', p: 4 }}>
            <Typography sx={{ fontSize: 20, fontWeight: 500, mb: 1 }}>{t('dg_noMetersTitle')}</Typography>
            <Typography sx={{ color: 'text.secondary' }}>{t('dg_noMetersText')}</Typography>
        </Card>
    );
}

export default function OverviewApp(props: OverviewAppProps): React.JSX.Element {
    const alive = useAlive(props.api);
    const { overview, error, loading, reload } = useOverview(props.api, alive);

    let content: React.JSX.Element;
    if (alive === false) {
        content = <NotAliveBanner api={props.api} />;
    } else if (loading && !overview) {
        content = (
            <Box sx={{ display: 'grid', gap: 2 }}>
                <Skeleton
                    variant="rounded"
                    height={120}
                />
                <Skeleton
                    variant="rounded"
                    height={200}
                />
            </Box>
        );
    } else if (!overview) {
        content = <Alert severity="error">{t('dg_loadError', error)}</Alert>;
    } else {
        content = (
            <>
                <ConnectionCard overview={overview} />
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <Box sx={{ flex: 1 }}>
                        <SectionTitle>{t('dg_meters')}</SectionTitle>
                    </Box>
                    <Button
                        size="small"
                        startIcon={loading ? <CircularProgress size={16} /> : <Refresh />}
                        onClick={() => void reload()}
                    >
                        {t('dg_refresh')}
                    </Button>
                </Box>
                {overview.meters.length === 0 ? (
                    <EmptyState />
                ) : (
                    <Box
                        sx={{
                            display: 'grid',
                            gap: 2,
                            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                        }}
                    >
                        {overview.meters.map(meter => (
                            <MeterCard
                                key={meter.serialNumber}
                                meter={meter}
                            />
                        ))}
                    </Box>
                )}
            </>
        );
    }
    return <Box sx={{ p: { xs: 1, sm: 2 }, maxWidth: 1280 }}>{content}</Box>;
}
