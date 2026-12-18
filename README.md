# Matomo LiveTab Plugin 

Requires Matomo 6 with the Live plugin enabled. For Matomo 5, use the `5.x-dev` branch.

## Description

LiveTab shows a counter in the browser tab for the selected Matomo website. By default it counts visits over the last 30 minutes and refreshes every 60 seconds. In personal settings, each user can choose visits, actions, unique visitors or converted visits, set the time window (1–2880 minutes) and change the refresh interval in seconds.

The counter abbreviates values starting at 1,000. For example, 1,000 appears as 1.00K and 3,120 as 3.12K.

![Screenshot](https://raw.github.com/tsteur/matomo-livetab-plugin/master/screenshots/Browser_Tab.png)

## Installation

See https://matomo.org/faq/plugins/#faq_21

## Tests

Run `npm test` with Node.js 18 or later. No dependencies need to be installed.
