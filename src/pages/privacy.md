---
layout: ../layouts/Markdown.astro
title: Privacy Policy · ParkSafe
description: How ParkSafe handles your location, device data and advertising data.
---

# ParkSafe Privacy Policy

**Last Updated:** December 2026

## Overview

ParkSafe ("we", "our", or "the app") is a parking assistance application that helps users find and understand parking regulations in New York City. We are committed to protecting your privacy and being transparent about our data practices.

## Information We Collect

### Location Data

- **What:** Your device's geographic coordinates (latitude and longitude)
- **When:** Only while you are actively using the app
- **Why:** To display parking signs and restrictions near your current location
- **Storage:** Location data is NOT stored on our servers. It is only used in real-time to query parking sign information and is immediately discarded.

### Local Device Data

- **Parking Reminders:** When you create reminders for parking restrictions, this information is stored locally on your device only. We do not have access to your reminders.
- **Preferences:** App settings and preferences are stored locally on your device.

### Diagnostic Data

- **What:** Crash reports, device model, and iOS version
- **When:** Only when the app crashes
- **Why:** To identify and fix bugs, improving app stability for all users
- **Storage:** Crash data is sent to Firebase Crashlytics (Google) and stored on their servers. This data does not include personal information, location, or any content from your reminders.

### Usage and Performance Data

To learn which features help and what is slow, ParkSafe sends Google's Firebase services a record of what is used in the app, never where.

- **Parking:** That the app offered to save your car and what you answered, that a car was saved, how (for example, imported from Apple Maps), how many signs the app offered and which in the list you picked, the kind of rule (for example, street cleaning), whether a reminder was set, and how many minutes the car stayed parked.
- **Features:** That the map filters, pin labels, search, sign details, alternate side calendar, reminders, notifications, Live Activity, auto-detect setup, Invite Friends or Share Car were used, whether a shared-car link worked, and that the app asked for a rating or you opened its App Store review page (never your rating or review).
- **Settings:** Whether notifications, location access and Live Activities are on, whether you have a ParkSafe widget, and whether auto-detect has run lately.
- **Purchases and ads:** That the Remove Ads screen, a purchase or an ad was shown, completed, cancelled or failed, whether a purchase started a free trial, and which pricing option the app showed you.
- **Performance:** How long the app takes to start and to load signs, and the size, speed and result of its network requests.
- **What comes with it:** A random identifier for your installation of the app (a new one if you reinstall), your device model, iOS and app version, and your approximate region. Google works out the region from your IP address, not from GPS.
- **Not included:** Your location, your car's location or address, which sign you parked at or opened, what you search for, and what a shared-car link contains.
- **Storage:** This data is handled by Google Analytics for Firebase and Firebase Performance Monitoring on Google's servers.

### Advertising Data

ParkSafe is supported by ads served through Google AdMob. To deliver and measure these ads, Google may collect:

- **What:** Your device's Advertising Identifier (IDFA), IP address, device model, iOS version, coarse location (derived from IP address, not GPS), and ad interaction events (impressions, clicks).
- **When:** When you view or interact with an in-app advertisement.
- **Why:** To serve relevant ads, measure ad performance, prevent ad fraud, and attribute installs.
- **Storage:** This data is handled by Google AdMob and Google's certified advertising partners under their own privacy policies.

You can disable IDFA collection at any time by denying tracking permission when prompted, or by going to iOS Settings → Privacy & Security → Tracking and turning off "Allow Apps to Request to Track" for ParkSafe. Denying tracking does not remove ads, but ads served will be non-personalized.

### Referral Program (Invite Friends)

When a friend installs ParkSafe with your code and parks for the first time, you both get a month without ads. To run this, ParkSafe sends Apple's signed record of your ParkSafe download (Apple's "app transaction") to our servers.

- **What:** An identifier Apple assigns to your Apple Account's download of ParkSafe (not your name, email or Apple Account address), the date you first downloaded ParkSafe, your invite code, the friend's code you used and when, whether you have parked since using it (only that it happened, not where), how many friends have used your code, and the date your ad-free time runs until.
- **When:** Only if you open Invite Friends, use a friend's code, or open an invite link. If you never use invites, nothing is sent.
- **Why:** To give you and your friends your ad-free months, and to make sure the new-user reward goes only to people installing ParkSafe for the first time.
- **Storage:** In a database on Amazon Web Services. The friend whose code you used sees only a count of friends who joined, not who you are.

### Sharing Your Parked Car

You can share where your car is parked as a link (share.parksafeapp.com/car). The link is made on your phone and goes only where you send it; ParkSafe keeps no copy of it.

- **What the link contains:** Where the car is parked, when it has to be moved by, the parking rule, and the car's address and sign as ParkSafe shows them.
- **Kept off our servers:** All of this is in the part of the link after the "#", which browsers and apps never send to a web server. Opening the link does not tell our servers where the car is.
- **Opening a shared car:** In the ParkSafe app, the shared car is saved on your device only, and removes itself 12 hours after its move-by time. To show that spot's parking signs, the app and the web page request sign data for that area the same way they do for your own location or the map (see Location Data and ParkSafe Website).

## Information We Do NOT Collect

- Personal identification information (name, email, phone number)
- Account or login information
- Browsing history outside of the ParkSafe app
- Contacts or address book
- Photos or media
- Precise GPS location for advertising purposes (your GPS location is used only in real-time to query parking signs and is never shared with advertisers)

## How We Use Information

Location data is used solely to:

1. Query our parking sign database for signs near your location
2. Display relevant parking restrictions on the map

We do NOT:

- Sell your data to third parties for monetary consideration
- Share your precise GPS location with advertisers
- Track your location history
- Build cross-app or cross-site user profiles ourselves

## Data Storage and Security

- **Server-side:** Apart from the referral records described above, which are tied to an identifier Apple assigns rather than to your name or contact details, we do not store personal or location data on our servers. API requests are processed in real-time and not logged with identifiable information.
- **Device-side:** Reminders and preferences are stored locally using iOS secure storage mechanisms.
- **Transit:** All communication with our servers uses HTTPS encryption.

## Third-Party Services

ParkSafe uses the following third-party services:

- **Amazon Web Services (AWS):** Hosts our API infrastructure. AWS does not receive any personal information. See [AWS Privacy Policy](https://aws.amazon.com/privacy/).
- **Apple MapKit:** Displays maps within the app. See [Apple Privacy Policy](https://www.apple.com/privacy/).
- **Firebase Crashlytics (Google):** Collects crash reports to help us improve app stability. This includes device model, OS version, and crash stack traces. No personal information is collected. See [Firebase Privacy Policy](https://firebase.google.com/support/privacy).
- **Firebase Analytics and Remote Config (Google):** Firebase Analytics collects the usage events listed under Usage and Performance Data, to help us understand how features are used. Remote Config sends the app its settings, such as which pricing option to show. See [Firebase Privacy Policy](https://firebase.google.com/support/privacy).
- **Firebase Performance Monitoring (Google):** Measures how fast the app starts and how its network requests perform. It records which service a request went to, not the request's details, which is where the map's coordinates are. See [Firebase Privacy Policy](https://firebase.google.com/support/privacy).
- **Google AdMob:** Serves in-app advertisements. AdMob may collect your Advertising Identifier (IDFA, if you grant tracking permission), IP address, device information, and ad interaction data. AdMob shares this data with Google-certified advertising partners to serve and measure ads. See [Google's Privacy & Terms](https://policies.google.com/technologies/ads) and the [list of Google's advertising partners](https://support.google.com/admob/answer/9012903).
- **Google User Messaging Platform (UMP):** Presents the consent message shown to users in regulated regions (EEA, UK, Switzerland, California, and other U.S. states with privacy laws). Your consent choices are stored on your device and transmitted to AdMob and advertising partners under the IAB Transparency and Consent Framework (TCF). See [UMP information](https://support.google.com/admob/answer/10115942).

## Your Rights and Choices

### Location Access

You can control location access at any time:

1. Go to iOS Settings > Privacy & Security > Location Services
2. Find ParkSafe and choose your preferred setting
3. You can use the app without location access, but you'll need to manually navigate the map

### Notifications

You can enable or disable notifications:

1. Go to iOS Settings > Notifications > ParkSafe
2. Toggle notifications on or off

### Advertising Choices

You have several ways to control how ads work in ParkSafe:

- **Tracking permission:** When prompted by iOS, you can deny tracking. This stops apps from using your IDFA to personalize ads. You can change this at any time in iOS Settings > Privacy & Security > Tracking.
- **Manage Privacy Choices:** If you live in a region with privacy laws (EEA, UK, Switzerland, California, etc.), ParkSafe shows a "Manage Privacy Choices" option in the app where you can review and update which advertising partners may process your data.
- **Remove Ads:** ParkSafe offers an in-app purchase to remove all ads. Once purchased, no ad-related data collection occurs during your session.

### Delete Data

To delete all locally stored data:

1. Delete the ParkSafe app from your device
2. All local data (reminders, preferences) will be permanently removed

Usage and performance data is tied only to a random identifier for that installation. If you reinstall ParkSafe, it gets a new one.

If you have used Invite Friends, email [parksafellc@gmail.com](mailto:parksafellc@gmail.com) with the invite code shown on that screen and we will delete your referral records.

## ParkSafe Website

This section covers the ParkSafe website (parksafeapp.com), including its parking sign map. The website has no accounts, no advertising and no cookies.

- **Your location:** The map asks for your location only when you tap the locate button. Your browser uses it to center the map; it is not sent to our servers.
- **Parking sign data:** To show signs, your browser requests sign data for the area of the map you are viewing from our servers on Amazon Web Services. Like any web request, these include your IP address, which Amazon Web Services may process to deliver the site and protect it from abuse. We do not keep records that identify you.
- **Address search:** Text you type into the search box is sent to NYC GeoSearch, an address search service run by the New York City Department of City Planning. Your recent searches are kept only in your browser's local storage on your device; clearing this site's data in your browser removes them.
- **Shared cars:** The shared-car page (share.parksafeapp.com/car) reads the car from its link in your browser. The car's details are never sent to our servers; the page loads the surrounding blocks' sign data and map images like the map does. Add to Calendar makes the calendar file in your browser. Add to Google Calendar and Walking directions open Google or Apple with the car's spot, only when you tap them.
- **Map images:** The base map comes from OpenFreeMap, which receives your IP address with each request for map images. See [OpenFreeMap's privacy policy](https://openfreemap.org/privacy/).

## Children's Privacy

ParkSafe is not directed at children under 13 years of age. We do not knowingly collect any information from children.

## Changes to This Policy

We may update this Privacy Policy from time to time. We will notify users of any material changes by updating the "Last Updated" date at the top of this policy.

## Contact Us

If you have questions about this Privacy Policy or our data practices, please contact us at:

**Email:** [parksafellc@gmail.com](mailto:parksafellc@gmail.com)

## California Residents

Under the California Consumer Privacy Act (CCPA) and California Privacy Rights Act (CPRA), California residents have the right to:

- Know what personal information is collected, used, and shared
- Opt out of the "sale" or "sharing" of personal information for cross-context behavioral advertising
- Limit the use of sensitive personal information
- Request deletion of personal information held about you

ParkSafe does not "sell" personal information for monetary consideration, but the use of your Advertising Identifier by Google AdMob and its certified partners to serve personalized ads may be considered "sharing" under California law. You can exercise your right to opt out at any time by:

1. Denying tracking when prompted by iOS, or disabling it in iOS Settings > Privacy & Security > Tracking
2. Selecting "Manage Privacy Choices" inside the app to opt out via the in-app consent message
3. Purchasing "Remove Ads" to disable all advertising

For other CCPA/CPRA requests, contact us at [parksafellc@gmail.com](mailto:parksafellc@gmail.com).

## European Users (GDPR)

ParkSafe complies with the EU General Data Protection Regulation (GDPR) and the UK GDPR.

**Legal basis for processing:**

- **Location data** (used in-app only, never stored on our servers): legitimate interest in providing the core app functionality.
- **Crash and diagnostic data:** legitimate interest in maintaining app stability.
- **Usage and performance data:** legitimate interest in understanding how the app is used and keeping it fast.
- **Referral data** (only if you use Invite Friends): necessary to provide the referral rewards you chose to take part in.
- **Advertising data** (IDFA, IP address, ad interaction data shared with AdMob and its partners): your consent, gathered through the Google User Messaging Platform consent message shown on first launch. You can withdraw consent at any time via "Manage Privacy Choices" inside the app, or by purchasing "Remove Ads" to disable advertising entirely.

**Your GDPR rights:**

- Access, rectify, or delete data held about you
- Object to or restrict processing
- Withdraw consent for advertising at any time
- Lodge a complaint with your local data protection authority

To exercise these rights, contact us at [parksafellc@gmail.com](mailto:parksafellc@gmail.com). Data held by Google AdMob and its advertising partners is governed by their own privacy policies, linked above.

---

### Summary

ParkSafe is designed with privacy in mind. We only use your location in real-time to show nearby parking signs—we don't store it, track it, or share it with advertisers. Your reminders stay on your device. We collect usage and performance data to improve the app, and it never says where you are or where you parked. ParkSafe is supported by ads served through Google AdMob; you can disable tracking, manage your consent choices in-app, or purchase "Remove Ads" to remove ads entirely.

---

**Need help?** Visit our [Support page](/support/) for FAQs and contact information.
