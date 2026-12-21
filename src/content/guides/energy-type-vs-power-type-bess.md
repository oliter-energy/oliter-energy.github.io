---
title: "Energy-Type vs Power-Type Containerized BESS: How to Choose"
summary: "Energy-type containerized battery systems are rated to discharge over roughly 8 to 10 hours, while power-type systems deliver their full output in about one hour. The difference is the ratio of kilowatts to kilowatt-hours. This guide explains C-rate, duration and typical duty cycles, then gives a worked method for choosing between the two from a load profile."
seoTitle: "Energy-Type vs Power-Type BESS: How to Choose | Oliter"
metaDescription: "Energy-type vs power-type containerized BESS compared: C-rate, duration, configurations from 250 kWh to 2 MWh, efficiency and how to size from a load profile."
category: "Selection guide"
readingTime: 9
lastmod: "2026-12-21"
published: true
noindex: false
order: 9
tags:
  - "Containerized BESS"
  - "Energy-type"
  - "Power-type"
  - "C-rate"
relatedProducts:
  - "containerized-bess-mw"
  - "fh-241-liquid-cooled-cabinet"
faq:
  - question: "What is the difference between energy-type and power-type battery storage?"
    answer: "Energy-type systems have more kilowatt-hours per kilowatt and are built to discharge over several hours, typically 8 to 10 hours for Oliter's 50 kW / 500 kWh to 250 kW / 2 MWh configurations. Power-type systems have about one kilowatt-hour per kilowatt and deliver their full output for about one hour, from 250 kW / 250 kWh to 1 MW / 1 MWh. Energy-type suits solar shifting and time-of-use arbitrage; power-type suits demand-charge management, frequency response and short ride-through."
  - question: "How do I know if I need an energy-type or power-type BESS?"
    answer: "Divide the energy you need to shift by the peak power you need to shave. If the answer is several hours, choose an energy-type configuration; if it is about one hour or less, choose a power-type configuration. For example, 200 kW of load for 6 hours is 1.2 MWh, which needs the 250 kW / 2 MWh energy-type unit. Shaving 500 kW for one hour is 500 kWh, which fits the 500 kW / 500 kWh power-type unit."
  - question: "Can an energy-type system handle a short power spike?"
    answer: "No, not beyond its rated power. An energy-type unit of 250 kW / 2 MWh has a power rating of 250 kW regardless of how much energy it stores. A 400 kW spike needs either a system rated at 400 kW or more, or a hybrid arrangement that pairs an energy-type unit with a power-type unit. Always check the rated output power separately from the energy capacity."
---

## What separates energy-type from power-type storage?

The difference is the ratio between power in kilowatts and energy in kilowatt-hours. A battery rated at 250 kW / 2 MWh can deliver 250 kW for 8 hours; a battery rated at 250 kW / 250 kWh delivers 250 kW for about 1 hour. The first is an energy-type system, built to move large amounts of energy from one time of day to another. The second is a power-type system, built to deliver or absorb high power quickly.

Technically, the ratio is the C-rate. Discharging a 2 MWh battery at 250 kW is a 0.125C rate. Discharging a 250 kWh battery at 250 kW is 1.0C. Cells, power conversion and thermal design are all tuned for the intended rate, so the choice is not just a container configuration; it decides what jobs the system can do.

## What configurations does Oliter offer?

Oliter's containerized battery energy storage systems are built in outdoor 20 ft to 40 ft containers, customised to the site, in two families:

| Type | Configuration | Rated power | Stored energy | Duration at rated power | Approximate C-rate |
|---|---|---|---|---|---|
| Energy-type | 50 kW / 500 kWh | 50 kW | 500 kWh | 10 hours | 0.10C |
| Energy-type | 100 kW / 1 MWh | 100 kW | 1,000 kWh | 10 hours | 0.10C |
| Energy-type | 250 kW / 2 MWh | 250 kW | 2,000 kWh | 8 hours | 0.125C |
| Power-type | 250 kW / 250 kWh | 250 kW | 250 kWh | 1 hour | 1.0C |
| Power-type | 500 kW / 500 kWh | 500 kW | 500 kWh | 1 hour | 1.0C |
| Power-type | 1 MW / 1 MWh | 1,000 kW | 1,000 kWh | 1 hour | 1.0C |

All six share the same grid interface and site requirements: three-phase four-wire output at 380/220 V or 480/220 V, 50 Hz or 60 Hz, a grid voltage range of 85% to 110% of rated voltage, voltage total harmonic distortion below 3% and current total harmonic distortion below 4.5%. Total system efficiency is at least 90%, cycle life is at least 3,000 cycles at 70% capacity, and forced-air cooling is rated from −20 °C to +60 °C ambient.

There is also a cabinet-sized option between the two families. The liquid-cooled [FH-241 cabinet](/products/fh-241-liquid-cooled-cabinet/) is rated at 100 kW / 241 kWh, a duration of about 2.4 hours, with a 110 kW peak output, up to 92% cycle efficiency and at least 6,000 cycles at 0.5C/0.5C to 70% end-of-life. Up to eight units can be paralleled to 800 kW / 1,928 kWh, which gives commercial sites a modular alternative when a container is too large or too slow to deploy.

## What jobs suit an energy-type system?

Energy-type systems are designed for duty cycles measured in hours per discharge:

- **Solar and wind shifting.** A site with a 500 kWp solar array generates most of its energy around midday and needs it in the evening. A 100 kW / 1 MWh energy-type unit can absorb the midday surplus at up to 100 kW and release it over the evening peak.
- **Time-of-use arbitrage.** Commercial tariffs with a high peak price and a low off-peak price reward charging at night and discharging during the day. The value is the price difference multiplied by the 500 kWh to 2 MWh moved each day, minus round-trip losses.
- **Peak shaving over long windows.** A factory that must hold a demand cap through an 8-hour shift can use a 250 kW / 2 MWh unit to cover the part of the shift above the cap.
- **Microgrid and off-grid support.** Islands, remote mines and weak grids need hours of storage to bridge evening load or generator maintenance windows. The [solar and microgrid solution](/solutions/solar-storage-microgrids/) describes these layouts.

## What jobs suit a power-type system?

Power-type systems are designed for short, high-power events, often several per day:

- **Demand-charge management.** Many commercial tariffs charge for the highest 15-minute average demand in the month. A 500 kW / 500 kWh power-type unit can clip a 500 kW spike for close to an hour, or handle several shorter spikes, which directly reduces the demand charge.
- **Frequency response and grid services.** 1 MW / 1 MWh units can inject or absorb a megawatt within a second or two of a frequency deviation, which is the kind of fast, shallow cycling power-type systems are built for.
- **Short ride-through and generator support.** A site that needs to ride through a 10 to 30 minute outage or bridge the gap while a generator starts needs high power for a short time, not a large energy reserve.
- **Data center and industrial backup support.** Short, high-power discharges stabilise the bus during switching events. The [data center power solution](/solutions/data-center-power/) covers this application.

## How do you choose from a load profile?

Work through the load data in four steps:

1. **Find the power target.** Identify the peak load you want to shave or the power level you need to supply, in kW. This sets the minimum rated power of the system.
2. **Find the energy target.** Multiply the average load you intend to cover by the number of hours you intend to cover it. This sets the minimum stored energy, before losses.
3. **Allow for efficiency and depth of discharge.** Oliter's containerized systems deliver at least 90% total system efficiency, so a 1 MWh stored delivers at least 0.9 MWh at the grid connection. Divide the delivered energy you need by 0.90 to get the required nominal energy.
4. **Divide energy by power.** If the result is several hours, you are in energy-type territory. If it is around one hour or less, you need power-type. The ratio also tells you how many units of each configuration you need.

### Worked example: energy-type

A commercial building has a 200 kW average evening load that must be covered for 6 hours, about 1.2 MWh delivered. Allowing for 90% efficiency, the battery must store about 1.33 MWh. A 250 kW / 2 MWh energy-type unit covers both the 200 kW power requirement and the 1.33 MWh energy requirement with margin, in one container.

### Worked example: power-type

A factory has a recurring 500 kW demand spike that lasts about 45 minutes each day. That is about 375 kWh delivered, or about 417 kWh stored after 90% efficiency. The 500 kW / 500 kWh power-type configuration supplies the 500 kW and the 417 kWh needed, and still has headroom for several shorter spikes on the same day.

If the energy target is larger than the power target suggests, or the site has both a long shift load and short spikes, consider a mixed portfolio: an energy-type unit for the daily shift plus a power-type unit, or several FH-241 cabinets, for the spikes and modular redundancy. The [battery storage sizing guide](/guides/how-to-size-a-battery-storage-system/) sets out the full six-step calculation.

## What else should be checked before ordering?

- **Cycle count and life.** Energy-type units will typically cycle once per day and power-type units several times per day. Both Oliter container families are rated for at least 3,000 cycles at 70% capacity; check the warranty terms against your expected annual throughput.
- **Grid connection.** Confirm the site's available voltage (380/220 V or 480/220 V) and frequency (50 Hz or 60 Hz), and whether the distribution utility requires a protection relay or power quality study.
- **Site conditions.** Containers are rated for −20 °C to +60 °C ambient and humidity below 90% non-condensing. Recommended storage temperature is −10 °C to +45 °C. Confirm the container can be sited outdoors with the required clearances.
- **Cooling choice.** Containers use forced-air cooling; for hotter sites or daily cycling where footprint matters, compare with the [liquid-cooled vs air-cooled BESS guide](/guides/liquid-cooled-vs-air-cooled-bess/) and the FH-241 cabinet.
- **Controls and dispatch.** Ask how the EMS will decide when to charge and discharge, whether revenue from arbitrage or demand response is part of the business case, and what metering data the site can provide.

## How Oliter can help

Oliter supplies containerized BESS in both energy-type configurations from 50 kW / 500 kWh to 250 kW / 2 MWh and power-type configurations from 250 kW / 250 kWh to 1 MW / 1 MWh, plus the 100 kW / 241 kWh liquid-cooled cabinet for modular commercial sites. Send your load profile and utility tariff through the [contact page](/contact/), and our engineers will match the configuration, efficiency and footprint to your project. The [commercial and utility storage category](/products/category/commercial-utility-storage/) lists all options in one place.
