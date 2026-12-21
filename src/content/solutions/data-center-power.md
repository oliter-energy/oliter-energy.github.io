---
title: "Battery Storage for Data Centers and UPS Backup"
summary: "Data centers and colocation sites use battery storage to ride through grid disturbances and bridge the gap until standby generators start. Oliter supplies 51.2 V 100 Ah 3U rack batteries, 204.8 V 100 Ah rack cabinets and containerized BESS for UPS backup, peak shaving and renewable integration. Engineers match each battery to the UPS DC bus voltage, required runtime and site conditions."
seoTitle: "Data Center Battery Storage & UPS Backup Solutions | Oliter"
metaDescription: "Data center battery storage: Oliter 51.2V and 204.8V rack batteries plus containerized BESS for UPS backup, runtime sizing and project documentation."
lastmod: "2026-12-21"
published: true
noindex: false
order: 1
image: "/images/solutions/data-center-power.jpg"
imageAlt: "Data center aisle lined with server racks and a row of battery cabinets in the foreground"
industries:
  - "Data centers"
  - "Colocation"
  - "Financial IT"
  - "Edge computing"
recommendedProducts:
  - "rack-51-2v-100ah"
  - "hv-rack-204-8v-100ah"
  - "containerized-bess-mw"
stats:
  - value: "51.2–204.8 V"
    label: "nominal voltage of the rack battery range"
  - value: "5.12–20.48 kWh"
    label: "capacity per rack module or cabinet"
  - value: "500 kWh–2 MWh"
    label: "energy-type container configurations"
faq:
  - question: "What battery runtime does a data center UPS need?"
    answer: "Enterprise and colocation data centers often specify five to fifteen minutes of battery runtime to ride through short grid disturbances and bridge the gap until standby generators accept load. Sites with unreliable grids or no generators may specify thirty minutes or more. Runtime depends on critical load, UPS efficiency, battery end-of-discharge voltage and temperature, so size from the actual UPS load profile rather than a rule of thumb."
  - question: "Should I use a 51.2 V rack battery or a 204.8 V rack cabinet?"
    answer: "A 51.2 V 100 Ah 3U module suits 48 V UPS strings, telecom-style cabinets and modular expansion where each module can be added separately. A 204.8 V 100 Ah cabinet suits larger UPS systems that accept a high-voltage DC bus and benefit from lower current, smaller cables and fewer parallel strings. The UPS DC input window and available rack space decide which is the better fit."
  - question: "Can a containerized BESS replace diesel generators for backup?"
    answer: "A containerized BESS can carry a large share of backup duty, especially for short outages and daily peak shaving, but whether it replaces generators depends on the required autonomy, fuel storage, generator permits and grid interconnection rules. Many campuses use a container for peak shaving and short outages while retaining generators for extended blackouts."
  - question: "What is the difference between VRLA and LiFePO4 batteries for a data center UPS?"
    answer: "VRLA batteries have the lowest first cost but need more floor space and weight per usable kilowatt-hour and are typically replaced every three to five years in a warm UPS room. LiFePO4 rack batteries deliver more usable energy per kilogram, include a BMS that reports state of charge and alarms, and tolerate daily partial cycling for peak shaving. Before converting, confirm that the UPS DC bus and charger match the 51.2 V or 204.8 V battery voltage window."
---

## What data center backup actually demands

A data center UPS battery has one job that matters more than any other: deliver full power the instant the utility supply falters, then keep delivering until the load transfers to generators or the grid recovers. That makes three parameters decisive — available power, delivered runtime at end of life, and confidence that the battery will not fail during a rare event.

Oliter approaches data center storage from the UPS DC bus outward. We confirm the UPS topology, nominal DC voltage, discharge window and inverter efficiency before proposing a battery. Then we calculate the string configuration at the end-of-discharge voltage, not at nominal voltage, so the quoted runtime remains achievable as the battery ages.

Oliter's engineering team completed a UPS battery replacement project for the Huatai Securities data center in 2026, an example of how financial IT sites use our rack and cabinet batteries to renew aging backup strings without changing the UPS platform.

## Recommended battery configurations

| Site requirement | Recommended product | Typical rating | Why it fits |
|---|---|---|---|
| 48 V UPS string or modular cabinet expansion | [51.2 V 100 Ah 3U rack battery](/products/rack-51-2v-100ah/) | 5.12 kWh, 56.8 V charge, 44.8 V cut-off | Standard 19-inch 3U format, front access, 100 A discharge |
| High-voltage UPS or battery-backed power shelf | [204.8 V 100 Ah rack battery](/products/hv-rack-204-8v-100ah/) | 20.48 kWh, 179.2–227.2 V, 50 A charge / 100 A discharge | 1,000 V DC system design, 3U modules, IP20 indoor cabinet |
| Campus backup, peak shaving or renewable firming | [Containerized BESS](/products/containerized-bess-mw/) | 500 kWh–2 MWh energy type, 50 kW–1 MW | Factory-integrated batteries, PCS, EMS and forced-air cooling |

For a 48 V architecture, the 3U module fits a standard 19-inch cabinet and can be serviced from the front. For a high-voltage UPS, the 204.8 V cabinet presents a 20.48 kWh battery in a 600 × 600 × 1,100 mm enclosure. Where the site needs megawatt-hour scale, the container platform comes in 20 to 40 ft enclosures with energy-type or power-type configurations.

## Sizing for runtime, not just kilowatt-hours

Runtime is a function of load, usable energy and discharge current. A 20.48 kWh battery does not deliver 20.48 kWh to the UPS at full power: the BMS reserve, inverter efficiency, cable losses, end-of-discharge voltage and end-of-life capacity margin all reduce the energy available to the IT load.

Use this sequence for a first-pass estimate:

1. Confirm the critical load in kW at the UPS output and the UPS efficiency at partial load.
2. Divide by the DC-to-AC efficiency and allowed depth of discharge to estimate DC energy per minute.
3. Add a design margin for cell ageing and temperature; size for end-of-life capacity rather than beginning-of-life capacity.
4. Check that continuous and peak discharge currents stay inside the battery's BMS limits at the lowest expected operating temperature.
5. Confirm the string voltage window against the UPS charge and cut-off settings.

Our guide to [battery storage for data centers](/guides/battery-storage-for-data-centers/) walks through a worked runtime example and explains why high-voltage strings reduce cable losses.

## Safety, monitoring and project documentation

Battery placement matters as much as battery capacity. A LiFePO4 rack belongs in a ventilated equipment room or dedicated battery room with fire detection, appropriate extinguishing media and clear service access. The BMS should integrate with site monitoring so cell voltage, temperature, state of charge and alarm events are visible to operations staff.

For project approval, Oliter supplies model datasheets, IEC 62619 and UN 38.3 test documentation and declarations covering the supplied models. Our [compliance records](/compliance/) explain the scope of each document, and we match the document set to the exact models on your purchase order.

Send the UPS model, critical load, required runtime, DC bus window and site temperature range, and Oliter's engineers will return a string configuration, datasheet pack and quotation for review.
