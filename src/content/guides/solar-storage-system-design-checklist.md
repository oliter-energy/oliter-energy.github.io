---
title: "Solar Storage System Design Checklist: From Site Survey to Commissioning"
summary: "A solar-plus-storage system only performs as designed when the PV array, inverter, battery and loads are planned together. This checklist walks through the site survey, array and inverter sizing, battery voltage matching, protection and earthing, commissioning tests and the documentation to hand over, with notes on Oliter's 51.2 V to 204.8 V battery range."
seoTitle: "Solar Storage System Design Checklist | Oliter"
metaDescription: "Solar storage design checklist: site survey, array and inverter sizing, battery matching, protection, commissioning tests and handover documents."
category: "Application guide"
readingTime: 8
lastmod: "2026-12-19"
published: true
noindex: false
order: 4
tags:
  - "Solar"
  - "System design"
  - "Commissioning"
relatedProducts:
  - "wall-mounted-51-2v-100ah"
  - "slim-stackable-153-6v-100ah"
  - "containerized-bess-mw"
faq:
  - question: "What battery voltage should a residential solar storage system use?"
    answer: "Most residential hybrid inverters use a 48 V nominal DC input, which pairs with a 51.2 V LiFePO4 battery such as the Oliter wall-mounted 51.2 V 100 Ah model with 5.12 kWh. Some high-voltage hybrid inverters accept 100 V to 600 V DC batteries, where the 153.6 V slim stackable or 204.8 V stackable and rack models fit. Always match the battery voltage window to the inverter's specified battery input range."
  - question: "How much PV capacity does a battery storage system need?"
    answer: "Size the array for the daily energy the battery must recharge plus daytime direct consumption. As a rough guide, a 5 kWh battery cycled once per day needs at least 1.2 to 1.5 times that energy in PV yield to cover charging losses and low-irradiance days. The exact ratio depends on location, seasonal irradiation, shading and whether the system is expected to be self-sufficient in winter."
  - question: "What documents should a solar storage installer hand over?"
    answer: "A complete handover pack includes the system single-line diagram, array layout and string calculations, battery specification and commissioning record, inverter settings, protection device ratings, earthing test results, as-built drawings and the operating and maintenance instructions. For commercial systems, add the structural and electrical compliance certificates required by the local authority."
---

## Why a checklist beats a shopping list

Solar storage projects fail for predictable reasons: a battery that cannot communicate with the inverter, a string voltage outside the inverter's window, a battery installed where it gets too hot, or a system handed over without the settings recorded. A design checklist catches those problems before equipment is ordered.

This checklist follows the order of a real project, from the first site visit to the handover pack. It is written for residential and commercial solar-plus-storage installations and references Oliter's battery formats where a concrete example helps. Use it alongside the [six-step sizing guide](/guides/how-to-size-a-battery-storage-system/).

## 1. Site survey

| Item | What to record | Why it matters |
|---|---|---|
| Location | Address, latitude, altitude, climate zone | Drives PV yield and battery temperature assumptions |
| Roof or ground mount | Orientation, tilt, shading at different times of year | Determines array yield |
| Electrical supply | Single or three-phase, voltage, main fuse rating | Sets inverter type and grid connection limits |
| Load profile | Monthly consumption and daytime versus evening split | Determines battery capacity and self-consumption rate |
| Equipment locations | Inverter, battery and meter positions, cable routes | Affects voltage drop, cable size and ventilation |
| Battery environment | Indoor or outdoor, ambient temperature range, humidity | Affects battery choice and capacity margin |
| Structural | Roof condition and load capacity, wall strength for wall-mounted batteries | Safety and warranty |
| Space | Dimensions of the plant room or battery cabinet area | Physical fit of the chosen battery |

A 51.2 V 100 Ah wall-mounted battery measures 675 × 475 × 186 mm and weighs 53 kg, so it needs a wall able to carry that load and clear space around it for ventilation. The slim stackable 153.6 V 100 Ah unit is 600 × 200 × 1620 mm and stands on the floor, which suits a plant room with more height than wall space.

## 2. Array and inverter sizing

1. Estimate daily consumption from twelve months of bills, not a single month.
2. Estimate specific PV yield for the location and tilt, allowing for shading, soiling and inverter losses.
3. Decide the share of daily consumption the battery should shift, usually the evening and night portion.
4. Size the array for that shifted energy plus daytime direct use, with a margin for low-irradiance days.
5. Choose the inverter for its continuous AC output, MPPT voltage window, maximum input current and battery voltage range.

Keep the array's peak power within the inverter's recommended DC overloading ratio, and check the maximum input current against the module's current at high irradiance. An oversized array on a small inverter wastes potential output in clear weather.

## 3. Matching the battery to the inverter

This is where most compatibility problems start. Confirm four things:

- **Nominal voltage.** A 48 V hybrid inverter expects a 51.2 V battery. The wall-mounted 51.2 V 100 Ah, rack 51.2 V 100 Ah and stackable 204.8 V models are not interchangeable.
- **Operating voltage window.** The inverter's battery input range must contain the battery's full operating range. The 51.2 V models run from 44.8 V to 56.8 V, the 153.6 V slim stackable from 134.4 V to 170.4 V, and the 204.8 V stackable and rack models from 179.2 V to 227.2 V.
- **Charge and discharge current.** The 51.2 V 100 Ah models are rated at 0.5 C continuous, about 50 A, with 1.0 C peak. Set the inverter's maximum charge and discharge current within those limits.
- **Communication.** Decide whether the inverter and battery will use CAN or RS485 communication, or whether the system will rely on voltage-based control. Communication gives the inverter accurate state of charge and allows the battery to request reduced charge current in cold conditions.

Also confirm the inverter's low-voltage cut-off. Setting it above the battery's minimum voltage will leave usable capacity unused; setting it below may let the battery's own protection disconnect first and alarm the system.

## 4. Protection, earthing and cabling

- Size DC cables for the maximum current and keep voltage drop below 1% to 2% on the DC side.
- Provide a DC isolator at the battery and, for high-voltage batteries, at the inverter.
- Use fuses or circuit breakers rated for the battery's prospective fault current.
- Apply overvoltage and lightning protection on both the PV and AC sides, with a common equipotential bonding bar.
- Earth the mounting structure, inverter enclosure and any exposed metalwork. Battery enclosures are typically earthed through the mounting frame; follow the manufacturer's instruction.
- Confirm residual-current device selection because solar inverters can have specific requirements for Type A or Type B devices.

## 5. Commissioning tests

| Test | Acceptance criterion |
|---|---|
| Open-circuit and operating voltage of each string | Within the inverter's allowed window and consistent between strings |
| Battery charge and discharge at rated current | Voltage, current and temperature within specification; no alarms |
| Communication between battery and inverter | State of charge and alarm data visible at both ends |
| DC isolator, fuse and breaker operation | Correct isolation and protection response |
| Insulation resistance of DC circuits | Above the local code minimum |
| Grid and battery switchover | Transfer works without dropping critical loads |
| Settings record | Inverter charge and discharge currents, cut-off voltages, communication settings recorded |

Record the commissioning results with the date and the installer's name.

## 6. Handover and documentation

The handover pack should contain the single-line diagram, array layout, string calculations, inverter manual and settings, battery specification and commissioning record, protection ratings, test results, as-built drawings and maintenance instructions. The owner should also receive a written explanation of how to isolate the battery and who to call for service.

## 7. Post-commissioning monitoring

Check the first month of operation in detail: charge and discharge energy, battery state of charge in the morning, any temperature alarms and whether the inverter is limiting charge current. Most integration issues appear in the first weeks. For larger systems, a maintenance plan with annual torque checks, thermal scans and capacity tests keeps the system reliable.

## Where Oliter fits

Oliter's storage range covers the battery side of this checklist: 51.2 V wall-mounted and rack batteries for 48 V hybrid systems, 153.6 V slim stackable and 204.8 V stackable or rack batteries for high-voltage inverters, and containerized systems from 50 kW / 500 kWh to 250 kW / 2 MWh for commercial and utility-scale plants. Read the [solar storage and microgrid solution](/solutions/solar-storage-microgrids/) and the [wall-mounted 51.2 V 100 Ah product page](/products/wall-mounted-51-2v-100ah/) for specifications. For a project-specific configuration, [send Oliter the site and inverter details](/contact/).
