---
title: "19-Inch Rack Batteries Explained: 3U, Capacity Strings and Parallel Limits"
summary: "A 19-inch rack battery puts standard LiFePO4 modules into the cabinet format telecom and UPS rooms already use. This guide explains what 3U means, how 51.2 V 3U modules and 204.8 V high-voltage cabinets differ, how parallel strings add capacity and current, and which limits to check before filling a rack."
seoTitle: "19-Inch Rack Battery Guide: 3U, Strings, Parallel Limits | Oliter"
metaDescription: "19-inch rack battery guide: what 3U means, 51.2V 100Ah 3U modules versus 204.8V high-voltage cabinets, parallel strings, current limits and rack planning."
category: "Selection guide"
readingTime: 9
lastmod: "2026-12-21"
published: true
noindex: false
order: 11
tags:
  - "Rack battery"
  - "19-inch rack"
  - "3U"
  - "Telecom & UPS"
relatedProducts:
  - "rack-51-2v-100ah"
  - "hv-rack-204-8v-100ah"
faq:
  - question: "What does 3U mean on a rack battery?"
    answer: "Rack height is measured in units of 1.75 inches, or 44.45 mm. A 3U battery occupies three of those units, about 133.35 mm of vertical space in a standard 19-inch cabinet. The Oliter 51.2 V 100 Ah rack battery is 3U high and measures 480 × 133 × 440 mm, so it fits standard 19-inch racks with front access for service."
  - question: "How many 51.2V 100Ah rack batteries can I connect in parallel?"
    answer: "The practical limit depends on the inverter or UPS, the busbar and fuse ratings, and the battery BMS parallel specification, so confirm the maximum count with the factory before designing the bank. As a sizing rule, each module adds 5.12 kWh and up to 100 A discharge, so three modules give 15.36 kWh and 300 A at 51.2 V. Design cables, fuses and disconnects for the full combined current, not for a single module."
  - question: "Can I connect four 51.2V rack batteries in series to get 204.8V?"
    answer: "Do not series-connect standard 51.2 V rack batteries unless the manufacturer explicitly rates them for series operation. Each module contains its own BMS referenced to its own negative terminal, and series connection generally requires a single controller managing all 64 cells. If you need a 204.8 V string, use the Oliter high-voltage rack battery, which is built as a 64S1P system inside one cabinet for 20.48 kWh."
---

## What makes a battery a "19-inch rack" battery?

A 19-inch rack battery is a module shaped to fit the standard equipment racks used in telecom exchanges, server rooms, UPS rooms and control cabinets. The rack standard fixes the width of the mounting face at 19 inches (482.6 mm), the mounting hole spacing, and the height unit called U, equal to 1.75 inches or 44.45 mm.

That is why rack battery specifications are written in U and not only in millimetres. A 3U module occupies three units, about 133.35 mm of vertical rack space, and slides into the same cabinet that would otherwise hold VRLA blocks, rectifiers or UPS modules. The benefit is practical: standard shelves, front access, known dimensions and easy replacement without rebuilding the room.

Oliter's rack range uses two approaches in the same 19-inch world. The 51.2 V 100 Ah battery is a single 3U module storing 5.12 kWh for 48 V systems. The 204.8 V 100 Ah high-voltage battery is a 600 × 600 × 1100 mm cabinet built from 19-inch 3U modules in a 64S1P configuration, storing 20.48 kWh for high-voltage DC buses. The cabinet is a rack-format system, not a single 3U box.

## What are the specifications of the two Oliter rack batteries?

| Property | Rack 51.2 V 100 Ah | High-voltage rack 204.8 V 100 Ah |
|---|---|---|
| Format | Single 19-inch 3U module | 19-inch 3U modules in a floor cabinet |
| Configuration | 16S LiFePO4 | 64S1P LiFePO4 |
| Nominal voltage | 51.2 V | 204.8 V |
| Operating voltage range | 44.8 V to 56.8 V | 179.2 V to 227.2 V |
| Rated energy | 5.12 kWh | 20.48 kWh |
| Max charge / discharge current | 50 A / 100 A | 50 A / 100 A |
| Dimensions (W × D × H) | 480 × 133 × 440 mm | 600 × 600 × 1100 mm |
| Weight | 41 ± 0.20 kg | Not listed per unit; plan cabinet floor loading with the factory |
| Internal resistance | 30 ± 0.05 mΩ | Not listed |
| Protection | Front-access enclosure | IP20 |
| Temperature | Check datasheet for site conditions | Charge 0 °C to +45 °C; discharge −20 °C to +45 °C |
| Typical use | 48 V UPS strings, telecom racks, 48 V inverters | High-voltage UPS and PCS DC buses, data centers, commercial storage |

Both use 3.2 V 100 Ah square aluminium-cased LiFePO4 cells. The 51.2 V module is the direct replacement for a 48 V bank of four 12 V VRLA blocks; the 204.8 V cabinet is intended for equipment that accepts a high-voltage DC input. If you are replacing a lead-acid string, the [lead-acid vs LiFePO4 comparison](/guides/lead-acid-vs-lifepo4-batteries/) explains the charger and maintenance differences.

## What does a "string" mean for rack batteries?

A string is a group of batteries connected to work as one DC source. In a 48 V rack system, the usual arrangement is parallel: each 51.2 V 100 Ah module connects across the same DC bus through its own fuse or breaker, and the modules share the load. Adding a module adds capacity and current:

| Parallel modules | Stored energy | Combined maximum discharge at 100 A each | Power at 51.2 V nominal |
|---|---|---|---|
| 1 | 5.12 kWh | 100 A | about 5.12 kW |
| 2 | 10.24 kWh | 200 A | about 10.24 kW |
| 3 | 15.36 kWh | 300 A | about 15.36 kW |
| 4 | 20.48 kWh | 400 A | about 20.48 kW |

Those combined currents are the sum of what the modules can deliver; the actual current is set by the load or charger. The installer must size busbars, fuses, circuit breakers and cables for the combined current, and check that the inverter or UPS does not ask for more than the bank can supply. In practice, most 48 V systems also need to keep charge and discharge currents within a limit that the battery BMS and inverter understand, so confirm the maximum parallel count with the factory for the exact model.

High-voltage strings work differently. The 204.8 V cabinet already contains 64 cells in series inside one enclosure, with a single BMS managing the whole string. It is rated at 100 A discharge, so one cabinet delivers 20.48 kW at nominal voltage. For larger systems, parallel high-voltage cabinets are possible, but the parallel limit and the combiner configuration should be designed with Oliter rather than assumed from low-voltage practice.

## Why not connect four 51.2V modules in series?

It is tempting arithmetic: four 51.2 V modules in series give 204.8 V, and four 5.12 kWh modules give 20.48 kWh. The catch is the BMS. Each 51.2 V module has its own battery management system measuring its own cells and switching its own MOSFETs. When modules are placed in series, each BMS is pushed to a different voltage relative to ground, they cannot easily share state-of-charge balancing information, and a single BMS opening under load interrupts the whole string.

Purpose-built high-voltage batteries solve this with one BMS designed for 64 series cells and a single service disconnect. That is why Oliter's 204.8 V rack battery is built as a 64S1P cabinet rather than sold as four 51.2 V modules with a series cable. If your UPS, PCS or inverter needs 204.8 V, choose the high-voltage cabinet; if it needs 48 V, parallel the 51.2 V modules.

## How do you plan the rack itself?

- **Height and depth.** Each 51.2 V module is 3U high and 440 mm deep. Confirm the cabinet has at least 3U of free height and rails or shelves rated for 41 kg per module, with space behind the module for cables and airflow.
- **Weight.** A 41 kg module is a two-person lift. Plan for a temporary shelf or lift when installing modules at waist height or above, and check the cabinet's total load rating with a full bank.
- **Front access.** The enclosure is designed for front access, so modules can be replaced without removing the cabinet. Leave clear floor space in front of the rack.
- **Ventilation.** The module is an enclosed rack unit without a stated IP rating; the high-voltage cabinet is IP20 for equipment rooms and white space, not for dusty, wet or outdoor locations. Keep the room within the battery's charge and discharge temperature limits and provide airflow so heat does not collect at the top of the cabinet.
- **Cables and protection.** Size DC cables for the combined current and keep them as short and as equal in length as practical between parallel modules so the modules share current evenly. Fit a fuse or breaker per module.
- **Communication and alarms.** Decide whether the UPS or site monitoring system needs to read the BMS over CAN or RS485, and whether dry contacts are needed for alarms. Include the requirement in the enquiry so the right communication option is quoted.

For a data center or telecom room layout, the [data center power solution](/solutions/data-center-power/) and the [telecom site power solution](/solutions/telecom-site-power/) describe the wider system, and the [data center battery guide](/guides/battery-storage-for-data-centers/) works through UPS sizing. The full [commercial and utility storage category](/products/category/commercial-utility-storage/) lists the cabinets, the [51.2 V rack battery](/products/rack-51-2v-100ah/) page and the [204.8 V high-voltage rack battery](/products/hv-rack-204-8v-100ah/) page give the complete specifications.

## How Oliter can help

Oliter builds both the 3U 51.2 V 100 Ah rack module and the 204.8 V high-voltage rack cabinet on the same 3.2 V 100 Ah cells, so the right format depends on your DC bus rather than on a different supplier. Send your UPS or inverter model, DC bus voltage and required runtime through the [contact page](/contact/), and our engineers will confirm the string count, cabinet layout and protection for your room.
