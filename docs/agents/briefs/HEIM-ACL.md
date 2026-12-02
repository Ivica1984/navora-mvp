---
id: HEIM-ACL
title: Station access — station lead and staff see only their own station
author: eng (founder order relayed; PO package contract to be added by po)
status: draft
updated: 2026-12-02
---

# HEIM-ACL — Station access

**Source.** Founder decision live to `eng`, 2026-12-02 ca. 16:55 Europe/Zurich, relayed on [#1994 7350679433](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7350679433) (not heard by `po`; to be recorded as FE). Wording: «ja, die stationsleitung soll nur ihre eigene Station sehen dürfen mit passowort einloggen und genau das gleich gilt für die mitarbeitenenden und die heimleitung. und ich möchte das du jetzt daran arbeitest und nichts anderes machst, bis du es nicht fertig gemacht hast, damit ich es wieder testen kann. das ist eine founder decision». Card answers: home lead = every station of her home; station lead = only her station, assigns and records absences there; staff = her station's plan, read only; staging accounts = synthetic, made by hand (FE-067).

## Problem
Today every member of a home sees every station (roles only per home: lead, planner, viewer). A station selector on the screen would only hide data that already reached the browser.

## Users and journey step
Home lead, station lead, staff member of a nursing home; the home's own roster (`/heim`, HEIM-DP).

## Outcome
A station lead and a staff member sign in with their own password and see only their own station; the home lead sees all stations and manages who sees which station.

## Acceptance criteria
- [ ] The home lead gives an existing confirmed account access as «Stationsleitung» or «Mitarbeitende» of one station, changes and withdraws it; each change is audited.
- [ ] A station lead sees only her station (stations, shifts, people, absences) and assigns, unassigns and records absences only there and only for her people.
- [ ] A staff member sees only her station's plan and has no form to change anything; she sees no colleague Pensum, shift model, monthly target, wish or rule code.
- [ ] Negative: a station lead cannot read or change another station, cannot propose a month, order externally, change settings or manage accesses; a planner cannot manage accesses; a home-wide role is never given or withdrawn by the access form; after withdrawal the person reads nothing.
- [ ] The restriction is in the database (pgTAP), not only on the screen; every older function stays closed to the new roles (fail closed).
- [ ] The header always names the role and the visible station; works at 390 px and 1440 px (e2e), and on staging (path 19).

## Rules and their input class
Access rules only (who may read and write which station): *visit/schedule fact*. No clinical content, no AI.

## AI leverage
None: fixed, checkable permission rules. No model.

## Not in this package
The canvas views A, B and P (FE-147, UX proposal with `uxa`), the A4 print, several stations per person, invitations by e-mail (D-26).

Technical design: ADR-244 in `docs/engineering/DECISIONS.md`; PR #2116.
