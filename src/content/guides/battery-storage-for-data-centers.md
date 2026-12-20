---
title: "Battery Storage for Data Centers: UPS, Rack and Room Planning"
summary: "Data center UPS batteries must carry the full load the instant grid power fails, then hand over cleanly to generators. This guide covers VRLA versus LiFePO4 choices for UPS, the 51.2 V and 204.8 V rack formats, room and cabinet planning, monitoring, and the questions to settle before specifying a replacement bank."
seoTitle: "Battery Storage for Data Centers: UPS & Rack Guide | Oliter"
metaDescription: "Data center UPS battery guide: VRLA vs LiFePO4, 51.2 V and 204.8 V rack batteries, cabinet and room planning, monitoring and replacement project checklist."
category: "Application guide"
readingTime: 9
lastmod: "2026-12-19"
published: true
noindex: false
order: 3
tags:
  - "Data center"
  - "UPS"
  - "Rack battery"
relatedProducts:
  - "rack-51-2v-100ah"
  - "hv-rack-204-8v-100ah"
  - "containerized-bess-mw"
faq:
  - question: "Why are data centers replacing VRLA UPS batteries with LiFePO4?"
    answer: "LiFePO4 rack batteries take up less floor space and weigh less per usable kilowatt-hour, tolerate more cycles, need no watering or equalisation, and include a battery management system that reports state of charge, voltage and temperature to the UPS or building management system. For a given UPS runtime, a lithium cabinet is usually smaller and lighter than the equivalent VRLA string."
  - question: "Can a 51.2 V rack battery be used in a UPS?"
    answer: "Yes, if the UPS is designed for a 48 V nominal DC bus or has a compatible DC input window. The Oliter 51.2 V 100 Ah 3U battery operates from 44.8 V to 56.8 V and delivers 5.12 kWh in a 480 × 133 × 440 mm chassis. For UPS systems with a higher DC bus, the 204.8 V high-voltage rack battery with 64 series cells is the appropriate choice."
  - question: "What is the difference between the 51.2 V rack and the 204.8 V rack battery?"
    answer: "The 51.2 V 3U unit is a single 16-cell module with 5.12 kWh for 48 V DC systems, while the 204.8 V rack cabinet contains 19-inch 3U modules in a 64-series configuration with 20.48 kWh, intended for high-voltage UPS and inverter DC buses up to 1,000 V. The high-voltage model needs a UPS or converter that accepts its 179.2 V to 227.2 V operating range."
---

## Why battery planning matters in a data center

In a data center, the UPS battery is the only thing standing between a grid failure and an outage. It has to deliver the full connected load within milliseconds of a power loss, hold the load long enough for generators to start and stabilise, and do so reliably for years of standby service.

That makes battery selection a risk decision as much as a cost decision. The battery must match the UPS DC bus, fit the room's floor loading and fire strategy, and be monitorable so that a weak string is found before an outage rather than during one. Oliter supplies rack batteries in two voltage classes and containerized systems for larger sites, and its batteries are used in UPS replacement projects including a 2026 battery replacement for a securities firm's data center.

## VRLA versus LiFePO4 for UPS

| Consideration | VRLA (AGM) | LiFePO4 rack battery |
|---|---|---|
| Typical usable depth of discharge | 50% to 60% to protect life | 80% to 90% |
| Footprint and weight per kWh | Larger and heavier | Smaller and lighter |
| Cycle life | Limited if discharged deeply | Thousands of cycles |
| Maintenance | Periodic inspection, equalisation, terminal checks | No watering or equalisation |
| Monitoring | External battery monitoring if fitted | Built-in battery management system reporting voltage, current, temperature and state of charge |
| High-rate discharge | Voltage sags under high current | Flat discharge curve holds voltage under load |
| Upfront cost | Lower | Higher |

For a UPS that only discharges a few times a year, VRLA can still be justifiable on price. For sites that expect frequent short discharges, a tight plant room or a need for per-cell monitoring, LiFePO4 rack batteries are often the more practical choice. The [lead-acid vs LiFePO4 comparison](/guides/lead-acid-vs-lifepo4-batteries/) covers the chemistry differences in more detail.

## Choosing the rack voltage

Oliter's rack range covers two DC voltage classes:

| Model | Configuration | Nominal energy | Voltage range | Format |
|---|---|---|---|---|
| Rack 51.2 V 100 Ah | 51.2 V, 100 Ah | 5.12 kWh | 44.8 V to 56.8 V | 19-inch 3U, 480 × 133 × 440 mm, 41 kg |
| HV rack 204.8 V 100 Ah | 64S1P, 204.8 V, 100 Ah | 20.48 kWh | 179.2 V to 227.2 V | 19-inch 3U modules in a cabinet, 600 × 600 × 1100 mm |

The 51.2 V rack battery is a direct fit for 48 V nominal UPS buses and completes a 5.12 kWh string in three rack units. The 204.8 V high-voltage cabinet is intended for UPS systems and converters with a high-voltage DC bus, and Oliter specifies the system for up to 1,000 V DC. Both models are rated at 0.5 C continuous charge and discharge and 1.0 C peak, with cell resistance around 30 mΩ on the 51.2 V unit.

Do not assume a high-voltage battery can be dropped into a 48 V UPS. Confirm the UPS DC input window, the number of series cells the UPS expects and its communication protocol before ordering. If the UPS needs a battery monitoring system or dry contacts for alarms, raise it during the enquiry so the correct BMS communication option is quoted.

## Sizing a UPS battery bank

The UPS nameplate gives apparent power in kVA and a power factor that converts it to kilowatts. To size the battery:

1. Multiply the connected critical load by the required ride-through time in hours to get the delivered energy.
2. Divide by the inverter efficiency and the usable depth of discharge. A UPS inverter is typically 92% to 96% efficient, and an 85% depth of discharge is a reasonable LiFePO4 assumption.
3. Check the discharge current against the battery's continuous rating. A 100 kW load at a 204.8 V nominal bus draws roughly 490 A, so the number of parallel strings must keep each string within its continuous current limit.
4. Add a margin for end-of-life capacity, typically 20% to 30%, so the bank still meets the runtime when it is old.

For a worked example of the energy calculation, see the [six-step sizing guide](/guides/how-to-size-a-battery-storage-system/). For a 100 kW facility needing two hours of ride-through, the delivered energy is 200 kWh; after inverter efficiency and depth of discharge, the nominal requirement is roughly 250 kWh, which points to a 250 kW / 250 kWh containerized power-type system or a large cabinet bank.

## Room and cabinet planning

Rack batteries solve the energy problem but introduce their own site requirements:

- **Floor loading.** A 204.8 V cabinet weighs roughly 600 kg to 800 kg depending on the module count. Check the raised-floor or slab rating and spread the load with a plinth if needed.
- **Ventilation and cooling.** LiFePO4 does not vent hydrogen in normal operation, but the room still needs airflow to keep the battery within its operating temperature range. The 51.2 V rack is rated for 0 °C to 50 °C charging and −20 °C to 55 °C discharging; the high-voltage cabinet is rated for 0 °C to 55 °C charging and −20 °C to 55 °C discharging.
- **Fire strategy.** Lithium battery rooms need a fire detection and suppression approach agreed with the insurer and local authority. Confirm the relevant code and the UPS manufacturer's requirements before finalising the layout.
- **Clearances.** Leave front and rear access for module replacement and cabling. Keep the battery away from heat sources and direct sunlight.
- **Cabling.** Higher-voltage strings use smaller cables for the same power, but DC isolators, fuses and busbar ratings must match the string voltage and fault current.

## Monitoring and integration

A rack battery's battery management system reports string voltage, current, state of charge, temperature and alarm status. Decide early whether the UPS will read that data over CAN, RS485 or dry contacts, or whether a separate battery monitoring system will aggregate the strings. The data should reach the building management system or data center infrastructure management platform so that trends, not just alarms, are visible.

## Containerized systems for larger sites

When the required energy grows beyond a few hundred kilowatt-hours, a containerized battery energy storage system is usually faster to deploy than a battery room. Oliter's 20 ft and 40 ft containers are available in energy-type configurations from 50 kW / 500 kWh to 250 kW / 2 MWh and power-type configurations from 250 kW / 250 kWh to 1 MW / 1 MWh. They operate at 380/220 V or 480/220 V, 50 or 60 Hz, with three-phase four-wire output, total harmonic distortion below 3% to 4.5%, round-trip efficiency of at least 90% and forced-air cooling rated from −20 °C to +60 °C.

A container is also the natural choice for a data center that wants to add peak shaving or grid-support revenue on top of UPS ride-through. The [containerized BESS product page](/products/containerized-bess-mw/) lists the full configurations.

## Replacement project checklist

For a UPS battery replacement, gather the following before asking for a quotation:

- UPS make, model, DC bus voltage and original battery configuration.
- Connected load in kW and required runtime at that load.
- Room dimensions, floor loading limit, ambient temperature and available cooling.
- Existing battery type, age and reason for replacement.
- Required BMS communication protocol and alarm interface.
- Destination country and the certification documents your insurer or authority requires.

Send those details through the [contact page](/contact/) and Oliter will confirm the rack model, string count and cabinet layout. For the application overview, see the [data center power solution](/solutions/data-center-power/), and for the rack hardware see the [51.2 V rack battery](/products/rack-51-2v-100ah/) and the [204.8 V high-voltage rack battery](/products/hv-rack-204-8v-100ah/).
