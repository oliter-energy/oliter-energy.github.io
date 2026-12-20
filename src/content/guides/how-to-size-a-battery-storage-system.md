---
title: "How to Size a Battery Storage System: A Six-Step Guide"
summary: "Sizing a battery storage system starts with the load, not the product catalog. This guide explains how to estimate daily shiftable energy, backup runtime, peak power and usable capacity, then apply depth-of-discharge, temperature and ageing margins. It includes worked examples for a home, a telecom site and a commercial building, plus the data to include in an RFQ."
seoTitle: "How to Size a Battery Storage System: 6 Steps | Oliter"
metaDescription: "Learn how to size a battery storage system from load data: shiftable energy, backup hours, peak power, depth of discharge, temperature margins and battery quantity."
category: "Selection guide"
readingTime: 9
lastmod: "2026-12-19"
published: true
noindex: false
order: 1
tags:
  - "System sizing"
  - "LiFePO4"
  - "RFQ"
relatedProducts:
  - "wall-mounted-51-2v-100ah"
  - "stackable-204-8v-100ah"
  - "rack-51-2v-100ah"
faq:
  - question: "What is the first number I need to size a battery?"
    answer: "Start with the load you want to serve, in kilowatts, and the number of hours or kilowatt-hours you need it served. Battery capacity in kilowatt-hours only becomes meaningful after those two inputs are known. A 20 kWh battery is too small for a 10 kW load over four hours and unnecessarily large for a 2 kW backup load over two hours."
  - question: "How much depth of discharge should I allow for LiFePO4?"
    answer: "LiFePO4 batteries tolerate deep discharge better than lead-acid, but sizing to 100% of nominal capacity leaves no margin for ageing, cold temperature or calibration drift. For a first estimate, use 80% to 90% of nominal capacity as usable energy, then check the battery management system limits and the inverter's low-voltage cut-off. Oliter's 25.6 V 120 Ah pack, for example, is rated for more than 4,500 cycles at 0.5 C and 80% depth of discharge."
  - question: "Does a larger battery always mean longer backup?"
    answer: "Only if the inverter and battery can deliver the load power and the load stays within the inverter's rating. A large battery paired with a small inverter will still trip on overload, and a battery discharged at a high rate may reach its cut-off voltage earlier than expected. Always check both energy capacity in kilowatt-hours and continuous power in kilowatts."
---

## Start with the load, not the battery catalog

The most common sizing mistake is to choose a battery first and look for a use for it afterwards. A better sequence is to define the load, the duration and the site conditions, then calculate the energy and power the battery must deliver. Only at that point does it make sense to pick a model from the catalog.

This guide uses a simple, conservative method that works for residential solar storage, telecom backup, UPS systems and small commercial installations. It deliberately avoids pretending that nominal battery capacity equals delivered energy, because a 5.12 kWh rack battery will not deliver 5.12 kWh to the load once converter efficiency, depth of discharge and ageing are taken into account.

## The six-step sizing method

| Step | Question | Output |
|---|---|---|
| 1. Energy | How much energy must the battery deliver per cycle or per outage? | Required delivered energy in kWh |
| 2. Power | What is the highest continuous load the battery must carry? | Required continuous power in kW |
| 3. Usable capacity | What depth of discharge and efficiency apply? | Nominal battery capacity in kWh |
| 4. Temperature | How cold or hot is the battery location? | Capacity correction factor |
| 5. Ageing | What capacity margin is needed for the design life? | End-of-life capacity target |
| 6. Topology | What voltage, format and quantity fit the site? | Model, series/parallel count and quantity |

### Step 1: Estimate the energy the battery must deliver

For a backup application, list each load in kilowatts and multiply by the hours it must run during an outage. For a solar self-consumption system, use the evening and night consumption that the battery is expected to shift, not the whole daily consumption.

It helps to separate loads into three tiers: essential (lighting, communications, controls), important (cooling, refrigeration, IT) and deferrable (water heating, EV charging). A battery sized for the essential and important tiers is often half the cost of one sized for everything.

### Step 2: Find the peak continuous power

Add up the loads that will run at the same time. Resistive loads draw their rated power continuously, while motors, compressors and pumps can draw three to six times their rated power at start-up. If the inverter cannot absorb that surge, the battery must supply it.

Check the battery's continuous and pulse current ratings. Oliter's 25.6 V 120 Ah pack is rated at 100 A continuous with a 200 A pulse for under five seconds, which is enough for a 2.5 kW continuous load and short motor starts. The 51.2 V 100 Ah rack and wall-mounted models are rated at 0.5 C continuous, or about 2.56 kW.

### Step 3: Convert delivered energy into nominal capacity

Divide the delivered energy by the usable depth of discharge and by the round-trip efficiency of the inverter and battery path:

Nominal capacity (kWh) = delivered energy (kWh) ÷ (depth of discharge × round-trip efficiency)

With an 85% depth of discharge and a 92% round-trip efficiency, the combined factor is about 0.78. A load that needs 10 kWh delivered therefore requires roughly 12.8 kWh of nominal capacity before temperature and ageing margins are added.

### Step 4: Apply the temperature margin

LiFePO4 loses usable capacity in the cold. Oliter's stackable 204.8 V and slim stackable 153.6 V batteries are rated for discharge from −20 °C to +45 °C and charge from 0 °C to +45 °C. A battery installed in an unheated outdoor cabinet in a cold climate should be sized with a 10% to 20% capacity margin, and charging below 0 °C must be blocked by the battery management system or avoided by heating.

Heat is the other risk. A battery placed in direct sun or in a hot plant room ages faster, so keep it shaded and ventilated whenever the site permits.

### Step 5: Allow for ageing

A new battery delivers more than an aged one. If the system must still meet the load after ten years, size for the end-of-life capacity, typically 70% to 80% of the initial value. Oliter's containerized systems are rated for at least 3,000 cycles at 70% depth of discharge, and the prismatic cell is rated for 4,000 cycles at 100% state of charge under laboratory conditions. Cycle life depends heavily on depth of discharge, temperature and charge rate, so treat catalog figures as test conditions rather than a guarantee for every site.

### Step 6: Choose the voltage and format

Match the battery voltage to the inverter's DC window. A 48 V hybrid inverter typically pairs with the 51.2 V wall-mounted or rack battery; a high-voltage inverter pairs with the 153.6 V or 204.8 V stackable and rack models; larger sites move to a 20 ft or 40 ft containerized system.

## Worked examples

| Application | Delivered energy | Depth of discharge and efficiency | Nominal before margins | Recommended Oliter configuration |
|---|---|---|---|---|
| Home backup, 3 kW essential load for 4 hours | 12 kWh | 0.85 × 0.92 | 15.3 kWh | Three 51.2 V 100 Ah wall-mounted units (15.36 kWh) |
| Telecom site, 1.2 kW load for 8 hours | 9.6 kWh | 0.85 × 0.90 | 12.5 kWh | One slim stackable 153.6 V 100 Ah (15.36 kWh) |
| Commercial building, 40 kW peak, 2 hours of UPS ride-through | 80 kWh | 0.85 × 0.95 | 99 kWh | Four HV rack 204.8 V 100 Ah cabinets (81.9 kWh) plus a second string, or a 100 kW / 1 MWh container for larger sites |

These examples are starting points. A real design also checks peak current, inverter cut-off voltage, cable sizing, ventilation and the space available for the battery.

## What to send with your RFQ

To get an accurate quotation and configuration from [Oliter's sales team](/contact/), include:

- A load list with continuous and start-up power for each item.
- Required backup hours for each load tier.
- Site location, ambient temperature range and whether the room is heated.
- Inverter or UPS make, model and DC input window.
- Single-phase or three-phase supply and grid voltage.
- Required certification and destination country.

With those six inputs, a supplier can size the battery, confirm the series and parallel configuration and quote the exact model rather than a rough equivalent. For a side-by-side view of the storage formats, see the [wall-mounted 51.2 V 100 Ah](/products/wall-mounted-51-2v-100ah/), the [stackable 204.8 V 100 Ah](/products/stackable-204-8v-100ah/) and the [containerized BESS](/products/containerized-bess-mw/).
