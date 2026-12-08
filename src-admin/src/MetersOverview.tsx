import React from 'react';
import { ConfigGeneric, type ConfigGenericProps, type ConfigGenericState } from '@iobroker/json-config';

import OverviewApp from './OverviewApp';

/** Custom jsonConfig component of the tab "Übersicht": connection and meters */
export default class MetersOverview extends ConfigGeneric<ConfigGenericProps, ConfigGenericState> {
    renderItem(): React.JSX.Element {
        return (
            <OverviewApp
                api={{
                    socket: this.props.oContext.socket,
                    instance: this.props.oContext.instance,
                    adapterName: this.props.oContext.adapterName,
                    themeType: this.props.oContext.themeType,
                    theme: this.props.oContext.theme,
                }}
            />
        );
    }
}
