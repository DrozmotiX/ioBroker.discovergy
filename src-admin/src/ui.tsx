import React from 'react';
import { Box, Chip, Paper, Typography, type SxProps, type Theme } from '@mui/material';
import { CheckCircle, Error as ErrorIcon, ElectricMeter, HourglassEmpty, History, LinkOff } from '@mui/icons-material';

import { t, type MeterStatus } from './api';

export function MeterAvatar(props: { size?: number }): React.JSX.Element {
    const size = props.size || 40;
    return (
        <Box
            sx={{
                width: size,
                height: size,
                borderRadius: '50%',
                flex: `0 0 ${size}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: theme => (theme.palette.mode === 'dark' ? 'rgba(108,180,238,.16)' : 'rgba(31,111,168,.10)'),
                color: 'primary.main',
            }}
        >
            <ElectricMeter sx={{ fontSize: size * 0.55 }} />
        </Box>
    );
}

const statusColors: Record<MeterStatus, 'success' | 'warning' | 'error' | 'default'> = {
    ok: 'success',
    error: 'error',
    outdated: 'warning',
    removed: 'default',
    waiting: 'default',
};

const statusIcons: Record<MeterStatus, React.JSX.Element> = {
    ok: <CheckCircle />,
    error: <ErrorIcon />,
    outdated: <History />,
    removed: <LinkOff />,
    waiting: <HourglassEmpty />,
};

/**
 * Status never only by colour: always icon and text
 *
 * @param props
 * @param props.status
 */
export function StatusChip(props: { status: MeterStatus }): React.JSX.Element {
    return (
        <Chip
            size="small"
            variant="outlined"
            color={statusColors[props.status]}
            icon={statusIcons[props.status]}
            label={t(`dg_status_${props.status}`)}
            sx={{ height: 24, borderRadius: '12px', fontWeight: 500 }}
        />
    );
}

export function Card(props: { children: React.ReactNode; sx?: SxProps<Theme> }): React.JSX.Element {
    return (
        <Paper
            elevation={1}
            sx={{ p: 2, borderRadius: 1, ...(props.sx || {}) }}
        >
            {props.children}
        </Paper>
    );
}

export function SectionTitle(props: { children: React.ReactNode }): React.JSX.Element {
    return <Typography sx={{ fontSize: 16, fontWeight: 500, mb: 1.5 }}>{props.children}</Typography>;
}

export const tabular: SxProps<Theme> = { fontVariantNumeric: 'tabular-nums' };
