// Classification of all state attributes possible
const stateAttrb = {
    actualityDuration: {
        name: '< unknown >',
        type: 'number',
        role: 'state',
        unit: '',
    },
    energy: {
        name: { en: 'Meter reading consumption total', de: 'Zählerstand Bezug gesamt' },
        type: 'number',
        role: 'value.energy.consumed',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energy1: {
        name: { en: 'Meter reading consumption T1', de: 'Zählerstand Bezug T1' },
        type: 'number',
        role: 'value.energy.consumed',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energy2: {
        name: { en: 'Meter reading consumption T2', de: 'Zählerstand Bezug T2' },
        type: 'number',
        role: 'value.energy.consumed',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energy3: {
        name: { en: 'Meter reading consumption T3', de: 'Zählerstand Bezug T3' },
        type: 'number',
        role: 'value.energy.consumed',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyOut: {
        name: { en: 'Meter reading feed-in total', de: 'Zählerstand Einspeisung gesamt' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyOut1: {
        name: { en: 'Meter reading feed-in T1', de: 'Zählerstand Einspeisung T1' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyOut2: {
        name: { en: 'Meter reading feed-in T2', de: 'Zählerstand Einspeisung T2' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyOut3: {
        name: { en: 'Meter reading feed-in T3', de: 'Zählerstand Einspeisung T3' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyProducer8: {
        name: { en: 'Meter reading producer register 8', de: 'Zählerstand Erzeuger Register 8' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyProducer9: {
        name: { en: 'Meter reading producer register 9', de: 'Zählerstand Erzeuger Register 9' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyProducer10: {
        name: { en: 'Meter reading producer register 10', de: 'Zählerstand Erzeuger Register 10' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyProducer506: {
        name: { en: 'Meter reading producer register 506', de: 'Zählerstand Erzeuger Register 506' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyProducer507: {
        name: { en: 'Meter reading producer register 507', de: 'Zählerstand Erzeuger Register 507' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyProducer763: {
        name: { en: 'Meter reading producer register 763', de: 'Zählerstand Erzeuger Register 763' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },

    serialNumber: {
        name: 'Serialnumber',
        type: 'number',
        role: 'state',
    },
    storageNumber: {
        name: 'Storage Number',
        type: 'number',
        role: 'state',
    },
    storageNumbers: {
        name: 'Storage Numbers',
        type: 'array',
        role: 'state',
    },
    gatewayStatus: {
        name: 'Gateway Status',
        type: 'number',
        role: 'state',
    },
    lastMeasurementTime: {
        name: { en: 'Last measurement', de: 'Letzte Messung' },
        type: 'number',
        role: 'value.time',
    },
    firstMeasurementTime: {
        name: { en: 'First measurement', de: 'Erste Messung' },
        type: 'number',
        role: 'value.time',
    },
    internalMeters: {
        name: 'internal Meters',
        type: 'number',
        role: 'state',
    },
    voltageScalingFactor: {
        name: 'voltage ScalingFactor',
        type: 'number',
        role: 'state',
    },
    currentScalingFactor: {
        name: 'current ScalingFactor',
        type: 'number',
        role: 'state',
    },
    scalingFactor: {
        name: 'scaling Factor',
        type: 'number',
        role: 'state',
    },
    loadProfileType: {
        name: 'loadProfileType',
        type: 'mixed',
        role: 'state',
    },
    measurementType: {
        name: 'measurementType',
        type: 'mixed',
        role: 'state',
    },
    outdated: {
        name: {
            en: 'Meter outdated (no measurement for 30 days or no longer in the account)',
            de: 'Zähler veraltet (seit 30 Tagen keine Messung oder nicht mehr im Konto)',
        },
        type: 'boolean',
        role: 'indicator',
        write: false,
    },
    submeter: {
        name: 'Submeter Present',
        type: 'boolean',
        role: 'indicator',
        write: false,
    },
    kWhScalingFactor: {
        name: 'kWh Scaling Factor',
        type: 'number',
        role: 'state',
        write: false,
    },
    type: {
        name: 'type',
        type: 'mixed',
        role: 'state',
    },
    administrationNumber: {
        name: 'administration Number',
        type: 'number',
        role: 'state',
    },
    location: {
        name: 'location',
        type: 'array',
        role: 'state',
    },
    fullSerialNumber: {
        name: 'full Serial Number',
        type: 'number',
        role: 'state',
    },
    manufacturerId: {
        name: 'manufacturer Id',
        type: 'number',
        role: 'state',
    },
    meterId: {
        name: 'meterId',
        type: 'number',
        role: 'state',
    },
    phase1Voltage: {
        name: { en: 'Voltage phase 1', de: 'Spannung Phase 1' },
        type: 'number',
        role: 'value.voltage',
        unit: 'V',
        factor: 1000,
    },
    phase2Voltage: {
        name: { en: 'Voltage phase 2', de: 'Spannung Phase 2' },
        type: 'number',
        role: 'value.voltage',
        unit: 'V',
        factor: 1000,
    },
    phase3Voltage: {
        name: { en: 'Voltage phase 3', de: 'Spannung Phase 3' },
        type: 'number',
        role: 'value.voltage',
        unit: 'V',
        factor: 1000,
    },
    phase1Power: {
        name: { en: 'Power phase 1', de: 'Leistung Phase 1' },
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    phase2Power: {
        name: { en: 'Power phase 2', de: 'Leistung Phase 2' },
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    phase3Power: {
        name: { en: 'Power phase 3', de: 'Leistung Phase 3' },
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    power: {
        name: 'Power',
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    power1: {
        name: { en: 'Power phase 1', de: 'Leistung Phase 1' },
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    power2: {
        name: { en: 'Power phase 2', de: 'Leistung Phase 2' },
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    power3: {
        name: { en: 'Power phase 3', de: 'Leistung Phase 3' },
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    Power: {
        name: { en: 'Power (consumption +, feed-in -)', de: 'Leistung (Bezug +, Einspeisung -)' },
        type: 'number',
        role: 'value.power',
        unit: 'W',
        factor: 1000,
    },
    Power_Consumption: {
        name: { en: 'Power consumption', de: 'Leistung Bezug' },
        type: 'number',
        role: 'value.power.consumed',
        unit: 'W',
        factor: 1000,
    },
    Power_T1_Consumption: {
        name: { en: 'Power phase 1 consumption', de: 'Leistung Phase 1 Bezug' },
        type: 'number',
        role: 'value.power.consumed',
        unit: 'W',
        factor: 1000,
    },
    Power_T2_Consumption: {
        name: { en: 'Power phase 2 consumption', de: 'Leistung Phase 2 Bezug' },
        type: 'number',
        role: 'value.power.consumed',
        unit: 'W',
        factor: 1000,
    },
    Power_T3_Consumption: {
        name: { en: 'Power phase 3 consumption', de: 'Leistung Phase 3 Bezug' },
        type: 'number',
        role: 'value.power.consumed',
        unit: 'W',
        factor: 1000,
    },
    Power_Delivery: {
        name: { en: 'Power feed-in', de: 'Leistung Einspeisung' },
        type: 'number',
        role: 'value.power.produced',
        unit: 'W',
        factor: 1000,
    },
    Power_T1_Delivery: {
        name: { en: 'Power phase 1 feed-in', de: 'Leistung Phase 1 Einspeisung' },
        type: 'number',
        role: 'value.power.produced',
        unit: 'W',
        factor: 1000,
    },
    Power_T2_Delivery: {
        name: { en: 'Power phase 2 feed-in', de: 'Leistung Phase 2 Einspeisung' },
        type: 'number',
        role: 'value.power.produced',
        unit: 'W',
        factor: 1000,
    },
    Power_T3_Delivery: {
        name: { en: 'Power phase 3 feed-in', de: 'Leistung Phase 3 Einspeisung' },
        type: 'number',
        role: 'value.power.produced',
        unit: 'W',
        factor: 1000,
    },
    printedFullSerialNumber: {
        name: 'Printed Full SerialNumber',
        type: 'mixed',
        role: 'state',
    },
    timestamp: {
        name: 'Timestamp of last value update',
        type: 'number',
        role: 'value.time',
    },
    uptime: {
        name: 'uptime',
        type: 'number',
        role: 'state',
    },
    voltage: {
        name: { en: 'Voltage', de: 'Spannung' },
        type: 'number',
        role: 'value.voltage',
        unit: 'V',
        factor: 1000,
    },
    voltage1: {
        name: { en: 'Voltage 1', de: 'Spannung 1' },
        type: 'number',
        role: 'value.voltage',
        unit: 'V',
        factor: 1000,
    },
    voltage2: {
        name: { en: 'Voltage 2', de: 'Spannung 2' },
        type: 'number',
        role: 'value.voltage',
        unit: 'V',
        factor: 1000,
    },
    voltage3: {
        name: { en: 'Voltage 3', de: 'Spannung 3' },
        type: 'number',
        role: 'value.voltage',
        unit: 'V',
        factor: 1000,
    },
    volume: {
        name: 'Volume',
        type: 'number',
        role: 'state',
        unit: 'm3',
    },
    // EMH meter additional state types - Reactive Energy
    reactiveEnergy: {
        name: 'Reactive Energy Total',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergy1: {
        name: 'Reactive Energy T1',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergy2: {
        name: 'Reactive Energy T2',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergy3: {
        name: 'Reactive Energy T3',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergy4: {
        name: 'Reactive Energy T4',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergyOut: {
        name: 'Reactive Energy Out Total',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergyOut1: {
        name: 'Reactive Energy Out T1',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergyOut2: {
        name: 'Reactive Energy Out T2',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergyOut3: {
        name: 'Reactive Energy Out T3',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    reactiveEnergyOut4: {
        name: 'Reactive Energy Out T4',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    // Capacitive Reactive Energy
    capacitiveReactiveEnergy: {
        name: 'Capacitive Reactive Energy Total',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergy1: {
        name: 'Capacitive Reactive Energy T1',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergy2: {
        name: 'Capacitive Reactive Energy T2',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergy3: {
        name: 'Capacitive Reactive Energy T3',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergy4: {
        name: 'Capacitive Reactive Energy T4',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergyOut: {
        name: 'Capacitive Reactive Energy Out Total',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergyOut1: {
        name: 'Capacitive Reactive Energy Out T1',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergyOut2: {
        name: 'Capacitive Reactive Energy Out T2',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergyOut3: {
        name: 'Capacitive Reactive Energy Out T3',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    capacitiveReactiveEnergyOut4: {
        name: 'Capacitive Reactive Energy Out T4',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    // Inductive Reactive Energy
    inductiveReactiveEnergy: {
        name: 'Inductive Reactive Energy Total',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergy1: {
        name: 'Inductive Reactive Energy T1',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergy2: {
        name: 'Inductive Reactive Energy T2',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergy3: {
        name: 'Inductive Reactive Energy T3',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergy4: {
        name: 'Inductive Reactive Energy T4',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergyOut: {
        name: 'Inductive Reactive Energy Out Total',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergyOut1: {
        name: 'Inductive Reactive Energy Out T1',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergyOut2: {
        name: 'Inductive Reactive Energy Out T2',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergyOut3: {
        name: 'Inductive Reactive Energy Out T3',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    inductiveReactiveEnergyOut4: {
        name: 'Inductive Reactive Energy Out T4',
        type: 'number',
        role: 'value.energy.reactive',
        unit: 'kvarh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    // Additional Energy Types
    energy4: {
        name: { en: 'Meter reading consumption T4', de: 'Zählerstand Bezug T4' },
        type: 'number',
        role: 'value.energy.consumed',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    energyOut4: {
        name: { en: 'Meter reading feed-in T4', de: 'Zählerstand Einspeisung T4' },
        type: 'number',
        role: 'value.energy.produced',
        unit: 'kWh',
        factor: 10000000000,
        // divided by the kWhScalingFactor of the meter (fallback: factor)
        scaling: 'kWh',
    },
    // Power Measurements
    reactivePower: {
        name: 'Reactive Power',
        type: 'number',
        role: 'value.power.reactive',
        unit: 'var',
        factor: 1000,
    },
    apparentPower: {
        name: 'Apparent Power',
        type: 'number',
        role: 'value.power',
        unit: 'VA',
        factor: 1000,
    },
    phase1ApparentPower: {
        name: 'Apparent Power Phase 1',
        type: 'number',
        role: 'value.power',
        unit: 'VA',
        factor: 1000,
    },
    phase2ApparentPower: {
        name: 'Apparent Power Phase 2',
        type: 'number',
        role: 'value.power',
        unit: 'VA',
        factor: 1000,
    },
    phase3ApparentPower: {
        name: 'Apparent Power Phase 3',
        type: 'number',
        role: 'value.power',
        unit: 'VA',
        factor: 1000,
    },
    phase1ReactivePower: {
        name: 'Reactive Power Phase 1',
        type: 'number',
        role: 'value.power.reactive',
        unit: 'var',
        factor: 1000,
    },
    phase2ReactivePower: {
        name: 'Reactive Power Phase 2',
        type: 'number',
        role: 'value.power.reactive',
        unit: 'var',
        factor: 1000,
    },
    phase3ReactivePower: {
        name: 'Reactive Power Phase 3',
        type: 'number',
        role: 'value.power.reactive',
        unit: 'var',
        factor: 1000,
    },
    // Current Measurements
    phase1Current: {
        name: 'Current Phase 1',
        type: 'number',
        role: 'value.current',
        unit: 'A',
        factor: 1000,
    },
    phase2Current: {
        name: 'Current Phase 2',
        type: 'number',
        role: 'value.current',
        unit: 'A',
        factor: 1000,
    },
    phase3Current: {
        name: 'Current Phase 3',
        type: 'number',
        role: 'value.current',
        unit: 'A',
        factor: 1000,
    },
    // Power Factor Measurements
    powerFactor: {
        name: 'Power Factor',
        type: 'number',
        role: 'state',
        unit: '',
    },
    phase1PowerFactor: {
        name: 'Power Factor Phase 1',
        type: 'number',
        role: 'state',
        unit: '',
    },
    phase2PowerFactor: {
        name: 'Power Factor Phase 2',
        type: 'number',
        role: 'state',
        unit: '',
    },
    phase3PowerFactor: {
        name: 'Power Factor Phase 3',
        type: 'number',
        role: 'state',
        unit: '',
    },
    // Frequency Measurement
    frequency: {
        name: 'Frequency',
        type: 'number',
        role: 'value.frequency',
        unit: 'Hz',
        factor: 1000,
    },
};

module.exports = stateAttrb;
