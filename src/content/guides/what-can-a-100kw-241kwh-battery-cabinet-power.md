---
title: "What Can a 100 kW / 241 kWh Battery Cabinet Actually Power?"
summary: "A 100 kW / 241 kWh liquid-cooled cabinet delivers roughly 200 kWh of usable AC energy once depth of discharge and efficiency are allowed for. That is about 8 hours at 25 kW, 4 hours at 50 kW or 2 hours at its full 100 kW rating. This guide turns the nameplate into runtimes, worked examples and a sizing checklist for commercial sites."
seoTitle: "100kW 241kWh Battery Cabinet: What Can It Power? | Oliter"
metaDescription: "A 100 kW / 241 kWh cabinet delivers about 200 kWh of usable AC energy: runtimes at 25, 50 and 100 kW, real use cases and how eight units scale to 800 kW."
category: "Application guide"
readingTime: 9
lastmod: "2026-12-21"
published: true
noindex: false
order: 10
tags:
  - "FH-241"
  - "C&I storage"
  - "Backup power"
  - "Peak shaving"
relatedProducts:
  - "fh-241-liquid-cooled-cabinet"
  - "containerized-bess-mw"
  - "rack-51-2v-100ah"
faq:
  - question: "How long can a 100 kW / 241 kWh battery run at full load?"
    answer: "At its rated 100 kW output, the Oliter FH-241 runs for a little over 2 hours, because 241 kWh divided by 100 kW is 2.41 hours. Allowing for a 90% depth of discharge and up to 92% cycle efficiency, about 200 kWh is delivered at the AC terminals, which gives roughly 2.0 hours at 100 kW, 4.0 hours at 50 kW or 8.0 hours at 25 kW. Its PCS can deliver 1.1× rated power, 110 kW, for a short peak."
  - question: "How many households can a 241 kWh cabinet back up?"
    answer: "A home that uses about 1,000 kWh per month consumes roughly 33 kWh per day, so a cabinet delivering about 200 kWh of usable AC energy covers that home for around 6 days. In practice, backup circuits are smaller than whole-home consumption, so a single cabinet can support essential loads in a small apartment building or several homes for a short outage."
  - question: "Can I expand the FH-241 beyond 241 kWh?"
    answer: "Yes. Up to eight FH-241 cabinets can be paralleled through their PCS, forming an 800 kW / 1,928 kWh system. That configuration uses the same ground-mounted footprint per cabinet, 1554 × 1315 mm, and the integrated EMS coordinates the units. Confirm the site's grid connection and protection requirements before designing a multi-unit system."
---

## How much energy does a 100 kW / 241 kWh cabinet actually deliver?

Start with the two numbers on the nameplate. 241 kWh is the stored DC energy, and 100 kW is the rated AC output power. Dividing energy by power gives the run time at full load: 241 kWh ÷ 100 kW = 2.41 hours.

Real systems lose a little energy in two places. The battery is not normally discharged to zero, so a 90% depth of discharge leaves about 217 kWh usable from the cells. The power conversion and battery system then convert that DC energy to AC with a cycle efficiency of up to 92%. 217 kWh × 0.92 ≈ 200 kWh delivered at the AC terminals. All of the planning numbers below use that 200 kWh usable AC figure, which is a conservative working estimate rather than a best-case claim.

## How long does it run different loads?

| Continuous AC load | Approximate run time from 200 kWh usable | Typical load |
|---|---|---|
| 10 kW | about 20 hours | Small shop, office lighting and IT, or a telecom room |
| 25 kW | about 8 hours | Retail unit, small workshop or a home with heat pump |
| 50 kW | about 4 hours | Restaurant, clinic, small factory shift or a fast-charging pair |
| 75 kW | about 2.7 hours | Commercial building during a grid outage |
| 100 kW | about 2.0 hours | Full rated output for peak shaving or backup |
| 110 kW (1.1× peak) | about 1.8 hours | Short-duration peak, not a continuous rating |

Run time scales roughly inversely with load: halve the load and you double the hours. That is why the same cabinet can look like an overnight energy store for a 25 kW load and a one-shift power reserve for a 100 kW load.

## What does that mean in real applications?

**Factory peak shaving.** A workshop with a 100 kW peak demand that lasts about two hours can shave 100 kW for 2 hours with one cabinet, or about 200 kWh per day, reducing both energy purchases at peak tariffs and the monthly demand charge. Over 250 working days that is roughly 50 MWh shifted per year.

**Commercial backup.** A clinic or restaurant with a 50 kW essential load gets about 4 hours of ride-through from a single cabinet, enough to cover most grid faults, protect refrigeration or medical equipment, and bridge the gap before a generator starts.

**Solar self-consumption.** A 200 kWp rooftop array generates roughly 800 kWh on a good day at four peak-sun hours. A 241 kWh cabinet can absorb about 30% of that daily output at midday and release it in the evening. The exact value depends on the site's surplus profile; the [solar and microgrid solution](/solutions/solar-storage-microgrids/) covers how storage fits into a PV system.

**EV charging support.** A 60 kWh electric vehicle needs 60 kWh for a full charge, so 200 kWh usable is roughly three full charges. With a 100 kW output the cabinet can support one 100 kW charger at full rate, or two 50 kW chargers, without upgrading the site's grid connection.

**Demand response and virtual power plants.** The FH-241's integrated EMS can take part in demand-response and virtual power plant (VPP) markets, so the same stored energy can earn revenue when the grid operator calls for load reduction, not only when the site needs backup.

## What are the limits and site requirements?

The cabinet is designed for outdoor ground-mounted installation and comes with its own power conversion and controls:

- **Footprint.** 1554 × 1315 × 2394 mm (W × D × H), about 2.04 m² of floor area, weighing no more than 2,600 kg. Plan clearances for service access and airflow around the unit.
- **Grid connection.** 380 V or 400 V three-phase four-wire AC at 50 Hz or 60 Hz, with 152 A rated output current and 167 A maximum output current, power factor adjustable from −1 to +1, and current harmonics of 3% or less. Confirm the site's transformer and protection settings allow the connection.
- **Environment.** Ambient −20 °C to +55 °C, altitude up to 2,000 m, IP55 enclosure and C4 corrosion protection. The battery charges from 0 °C to +55 °C and discharges from −20 °C to +55 °C; liquid cooling with low-temperature heating keeps the battery below 38 °C at full power with under 3 °C temperature difference.
- **Life.** At least 6,000 cycles at 25 ± 2 °C and 0.5C/0.5C to 70% end-of-life, which supports one full cycle per day for well over 15 years under the stated test conditions.

## How does it scale beyond one cabinet?

Up to eight cabinets can be paralleled through their PCS. Eight units form an 800 kW / 1,928 kWh system with roughly 1,600 kWh of usable AC energy. That is about the same stored energy as a 2 MWh container, but with 800 kW of power instead of 250 kW, and it can be built in 241 kWh steps as load grows.

| Configuration | Rated power | Stored energy | Usable AC energy (approx.) | Run time at rated power | Best fit |
|---|---|---|---|---|---|
| 1 × FH-241 | 100 kW | 241 kWh | about 200 kWh | about 2 hours | Small C&I site, peak shaving, backup |
| 4 × FH-241 | 400 kW | 964 kWh | about 800 kWh | about 2 hours | Larger building or EV charging hub |
| 8 × FH-241 | 800 kW | 1,928 kWh | about 1,600 kWh | about 2 hours | Industrial site or microgrid |
| Container, energy-type | 250 kW | 2 MWh | at least 1.8 MWh | 8 hours | Solar shifting, long-duration arbitrage |
| Container, power-type | 1 MW | 1 MWh | at least 0.9 MWh | 1 hour | Demand-charge management, frequency response |

If a site needs 8 hours of energy shifting rather than 2 hours, the [containerized BESS](/products/containerized-bess-mw/) range is usually the better fit. The [energy-type vs power-type BESS guide](/guides/energy-type-vs-power-type-bess/) explains that trade-off, and the [liquid-cooled vs air-cooled BESS guide](/guides/liquid-cooled-vs-air-cooled-bess/) explains why the cabinet uses liquid cooling.

## How do you size a cabinet for your site?

1. **List the loads you want to support** and decide which are essential during an outage or what level you want to shave at peak.
2. **Estimate the average load** for each period, in kW, and multiply by the hours you need. Aim for a delivered energy figure in kWh.
3. **Allow for usable energy.** Divide the delivered energy by 0.9 to account for depth of discharge, efficiency and end-of-life margin, then compare with the 241 kWh nameplate.
4. **Check the power.** The peak load must not exceed 100 kW continuous per cabinet, or 110 kW for short periods.
5. **Count the cycles.** One cycle per day or fewer is comfortable for a 6,000-cycle rating. More cycles per day may need more cabinets or a different design.
6. **Confirm the site.** Check floor area, access, ambient temperature, altitude and grid connection before quoting.

The [battery storage sizing guide](/guides/how-to-size-a-battery-storage-system/) walks through the same calculation with more detail and worked examples.

## How Oliter can help

The FH-241 combines 100 kW of PCS, 241 kWh of LFP storage, liquid cooling and an EMS in one outdoor cabinet, so a single unit is a complete storage system rather than a component that needs separate inverters. Send your load list, target runtime and site conditions through the [contact page](/contact/), and our engineers will confirm how many cabinets your project needs and how they fit the [commercial and utility storage range](/products/category/commercial-utility-storage/).
