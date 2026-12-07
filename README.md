# PR #33 — iOS-native PWA rework: walkthroughs and screenshots

Recorded against the seeded demo account (`scripts/demo-seed.ts`) on the PR branch build. Phone is 390×844 @2x with touch emulation (swipe-to-delete is a real touch drag); desktop is 1280×800. Taps and clicks show as a grey ring.

## Videos

| | |
|---|---|
| Phone · light | [walkthrough-mobile-light.mp4](videos/walkthrough-mobile-light.mp4?raw=true) |
| Phone · dark | [walkthrough-mobile-dark.mp4](videos/walkthrough-mobile-dark.mp4?raw=true) |
| Desktop · light | [walkthrough-desktop-light.mp4](videos/walkthrough-desktop-light.mp4?raw=true) |
| Desktop · dark | [walkthrough-desktop-dark.mp4](videos/walkthrough-desktop-dark.mp4?raw=true) |

Each video covers: sign-in, Today (week strip, month calendar, goal adjustment), the Add sheet (quick add, manual entry, basket), entry detail, swipe-to-delete with Undo (phone) / context menu (desktop), Trends, weight goal, calendar, every Settings page, welcome sheet replay, a linked person's read-only day and its sharing page.

## Screenshots

<details><summary><b>Phone · light</b> (46 screens)</summary>

| | | |
|---|---|---|
| <img src="screenshots/mobile-light/01-landing.png" width="180"><br><sub>landing</sub> | <img src="screenshots/mobile-light/02-login.png" width="180"><br><sub>login</sub> | <img src="screenshots/mobile-light/03-today.png" width="180"><br><sub>today</sub> |
| <img src="screenshots/mobile-light/04-today-scrolled.png" width="180"><br><sub>today scrolled</sub> | <img src="screenshots/mobile-light/05-today-other-day.png" width="180"><br><sub>today other day</sub> | <img src="screenshots/mobile-light/06-month-calendar.png" width="180"><br><sub>month calendar</sub> |
| <img src="screenshots/mobile-light/07-goal-adjust.png" width="180"><br><sub>goal adjust</sub> | <img src="screenshots/mobile-light/08-add-sheet.png" width="180"><br><sub>add sheet</sub> | <img src="screenshots/mobile-light/09-add-search.png" width="180"><br><sub>add search</sub> |
| <img src="screenshots/mobile-light/10-add-basket.png" width="180"><br><sub>add basket</sub> | <img src="screenshots/mobile-light/11-add-manual.png" width="180"><br><sub>add manual</sub> | <img src="screenshots/mobile-light/12-today-after-log.png" width="180"><br><sub>today after log</sub> |
| <img src="screenshots/mobile-light/13-entry-detail.png" width="180"><br><sub>entry detail</sub> | <img src="screenshots/mobile-light/14-entry-detail-scrolled.png" width="180"><br><sub>entry detail scrolled</sub> | <img src="screenshots/mobile-light/15-swipe-delete.png" width="180"><br><sub>swipe delete</sub> |
| <img src="screenshots/mobile-light/16-delete-undo-toast.png" width="180"><br><sub>delete undo toast</sub> | <img src="screenshots/mobile-light/17-trends.png" width="180"><br><sub>trends</sub> | <img src="screenshots/mobile-light/18-trends-scrolled.png" width="180"><br><sub>trends scrolled</sub> |
| <img src="screenshots/mobile-light/19-weight-goal.png" width="180"><br><sub>weight goal</sub> | <img src="screenshots/mobile-light/20-trends-calendar.png" width="180"><br><sub>trends calendar</sub> | <img src="screenshots/mobile-light/21-settings.png" width="180"><br><sub>settings</sub> |
| <img src="screenshots/mobile-light/22-settings-scrolled.png" width="180"><br><sub>settings scrolled</sub> | <img src="screenshots/mobile-light/23-welcome-1.png" width="180"><br><sub>welcome 1</sub> | <img src="screenshots/mobile-light/24-welcome-5.png" width="180"><br><sub>welcome 5</sub> |
| <img src="screenshots/mobile-light/25-settings-account.png" width="180"><br><sub>settings account</sub> | <img src="screenshots/mobile-light/26-settings-account-email.png" width="180"><br><sub>settings account email</sub> | <img src="screenshots/mobile-light/27-settings-account-password.png" width="180"><br><sub>settings account password</sub> |
| <img src="screenshots/mobile-light/28-settings-account-two-factor.png" width="180"><br><sub>settings account two factor</sub> | <img src="screenshots/mobile-light/29-settings-account-passkeys.png" width="180"><br><sub>settings account passkeys</sub> | <img src="screenshots/mobile-light/30-settings-nutrition.png" width="180"><br><sub>settings nutrition</sub> |
| <img src="screenshots/mobile-light/31-settings-favorites.png" width="180"><br><sub>settings favorites</sub> | <img src="screenshots/mobile-light/32-settings-favorites-new.png" width="180"><br><sub>settings favorites new</sub> | <img src="screenshots/mobile-light/33-settings-language.png" width="180"><br><sub>settings language</sub> |
| <img src="screenshots/mobile-light/34-settings-units.png" width="180"><br><sub>settings units</sub> | <img src="screenshots/mobile-light/35-settings-timezone.png" width="180"><br><sub>settings timezone</sub> | <img src="screenshots/mobile-light/36-settings-display.png" width="180"><br><sub>settings display</sub> |
| <img src="screenshots/mobile-light/37-settings-ai.png" width="180"><br><sub>settings ai</sub> | <img src="screenshots/mobile-light/38-settings-data.png" width="180"><br><sub>settings data</sub> | <img src="screenshots/mobile-light/39-settings-api-tokens.png" width="180"><br><sub>settings api tokens</sub> |
| <img src="screenshots/mobile-light/40-settings-legal.png" width="180"><br><sub>settings legal</sub> | <img src="screenshots/mobile-light/41-settings-report.png" width="180"><br><sub>settings report</sub> | <img src="screenshots/mobile-light/42-settings-linked.png" width="180"><br><sub>settings linked</sub> |
| <img src="screenshots/mobile-light/43-person-day.png" width="180"><br><sub>person day</sub> | <img src="screenshots/mobile-light/44-person-sharing.png" width="180"><br><sub>person sharing</sub> | <img src="screenshots/mobile-light/45-admin.png" width="180"><br><sub>admin</sub> |
| <img src="screenshots/mobile-light/46-admin-scrolled.png" width="180"><br><sub>admin scrolled</sub> |  |  |

</details>

<details><summary><b>Phone · dark</b> (46 screens)</summary>

| | | |
|---|---|---|
| <img src="screenshots/mobile-dark/01-landing.png" width="180"><br><sub>landing</sub> | <img src="screenshots/mobile-dark/02-login.png" width="180"><br><sub>login</sub> | <img src="screenshots/mobile-dark/03-today.png" width="180"><br><sub>today</sub> |
| <img src="screenshots/mobile-dark/04-today-scrolled.png" width="180"><br><sub>today scrolled</sub> | <img src="screenshots/mobile-dark/05-today-other-day.png" width="180"><br><sub>today other day</sub> | <img src="screenshots/mobile-dark/06-month-calendar.png" width="180"><br><sub>month calendar</sub> |
| <img src="screenshots/mobile-dark/07-goal-adjust.png" width="180"><br><sub>goal adjust</sub> | <img src="screenshots/mobile-dark/08-add-sheet.png" width="180"><br><sub>add sheet</sub> | <img src="screenshots/mobile-dark/09-add-search.png" width="180"><br><sub>add search</sub> |
| <img src="screenshots/mobile-dark/10-add-basket.png" width="180"><br><sub>add basket</sub> | <img src="screenshots/mobile-dark/11-add-manual.png" width="180"><br><sub>add manual</sub> | <img src="screenshots/mobile-dark/12-today-after-log.png" width="180"><br><sub>today after log</sub> |
| <img src="screenshots/mobile-dark/13-entry-detail.png" width="180"><br><sub>entry detail</sub> | <img src="screenshots/mobile-dark/14-entry-detail-scrolled.png" width="180"><br><sub>entry detail scrolled</sub> | <img src="screenshots/mobile-dark/15-swipe-delete.png" width="180"><br><sub>swipe delete</sub> |
| <img src="screenshots/mobile-dark/16-delete-undo-toast.png" width="180"><br><sub>delete undo toast</sub> | <img src="screenshots/mobile-dark/17-trends.png" width="180"><br><sub>trends</sub> | <img src="screenshots/mobile-dark/18-trends-scrolled.png" width="180"><br><sub>trends scrolled</sub> |
| <img src="screenshots/mobile-dark/19-weight-goal.png" width="180"><br><sub>weight goal</sub> | <img src="screenshots/mobile-dark/20-trends-calendar.png" width="180"><br><sub>trends calendar</sub> | <img src="screenshots/mobile-dark/21-settings.png" width="180"><br><sub>settings</sub> |
| <img src="screenshots/mobile-dark/22-settings-scrolled.png" width="180"><br><sub>settings scrolled</sub> | <img src="screenshots/mobile-dark/23-welcome-1.png" width="180"><br><sub>welcome 1</sub> | <img src="screenshots/mobile-dark/24-welcome-5.png" width="180"><br><sub>welcome 5</sub> |
| <img src="screenshots/mobile-dark/25-settings-account.png" width="180"><br><sub>settings account</sub> | <img src="screenshots/mobile-dark/26-settings-account-email.png" width="180"><br><sub>settings account email</sub> | <img src="screenshots/mobile-dark/27-settings-account-password.png" width="180"><br><sub>settings account password</sub> |
| <img src="screenshots/mobile-dark/28-settings-account-two-factor.png" width="180"><br><sub>settings account two factor</sub> | <img src="screenshots/mobile-dark/29-settings-account-passkeys.png" width="180"><br><sub>settings account passkeys</sub> | <img src="screenshots/mobile-dark/30-settings-nutrition.png" width="180"><br><sub>settings nutrition</sub> |
| <img src="screenshots/mobile-dark/31-settings-favorites.png" width="180"><br><sub>settings favorites</sub> | <img src="screenshots/mobile-dark/32-settings-favorites-new.png" width="180"><br><sub>settings favorites new</sub> | <img src="screenshots/mobile-dark/33-settings-language.png" width="180"><br><sub>settings language</sub> |
| <img src="screenshots/mobile-dark/34-settings-units.png" width="180"><br><sub>settings units</sub> | <img src="screenshots/mobile-dark/35-settings-timezone.png" width="180"><br><sub>settings timezone</sub> | <img src="screenshots/mobile-dark/36-settings-display.png" width="180"><br><sub>settings display</sub> |
| <img src="screenshots/mobile-dark/37-settings-ai.png" width="180"><br><sub>settings ai</sub> | <img src="screenshots/mobile-dark/38-settings-data.png" width="180"><br><sub>settings data</sub> | <img src="screenshots/mobile-dark/39-settings-api-tokens.png" width="180"><br><sub>settings api tokens</sub> |
| <img src="screenshots/mobile-dark/40-settings-legal.png" width="180"><br><sub>settings legal</sub> | <img src="screenshots/mobile-dark/41-settings-report.png" width="180"><br><sub>settings report</sub> | <img src="screenshots/mobile-dark/42-settings-linked.png" width="180"><br><sub>settings linked</sub> |
| <img src="screenshots/mobile-dark/43-person-day.png" width="180"><br><sub>person day</sub> | <img src="screenshots/mobile-dark/44-person-sharing.png" width="180"><br><sub>person sharing</sub> | <img src="screenshots/mobile-dark/45-admin.png" width="180"><br><sub>admin</sub> |
| <img src="screenshots/mobile-dark/46-admin-scrolled.png" width="180"><br><sub>admin scrolled</sub> |  |  |

</details>

<details><summary><b>Desktop · light</b> (46 screens)</summary>

| | | |
|---|---|---|
| <img src="screenshots/desktop-light/01-landing.png" width="300"><br><sub>landing</sub> | <img src="screenshots/desktop-light/02-login.png" width="300"><br><sub>login</sub> | <img src="screenshots/desktop-light/03-today.png" width="300"><br><sub>today</sub> |
| <img src="screenshots/desktop-light/04-today-scrolled.png" width="300"><br><sub>today scrolled</sub> | <img src="screenshots/desktop-light/05-today-other-day.png" width="300"><br><sub>today other day</sub> | <img src="screenshots/desktop-light/06-month-calendar.png" width="300"><br><sub>month calendar</sub> |
| <img src="screenshots/desktop-light/07-goal-adjust.png" width="300"><br><sub>goal adjust</sub> | <img src="screenshots/desktop-light/08-add-sheet.png" width="300"><br><sub>add sheet</sub> | <img src="screenshots/desktop-light/09-add-search.png" width="300"><br><sub>add search</sub> |
| <img src="screenshots/desktop-light/10-add-basket.png" width="300"><br><sub>add basket</sub> | <img src="screenshots/desktop-light/11-add-manual.png" width="300"><br><sub>add manual</sub> | <img src="screenshots/desktop-light/12-today-after-log.png" width="300"><br><sub>today after log</sub> |
| <img src="screenshots/desktop-light/13-entry-detail.png" width="300"><br><sub>entry detail</sub> | <img src="screenshots/desktop-light/14-entry-detail-scrolled.png" width="300"><br><sub>entry detail scrolled</sub> | <img src="screenshots/desktop-light/15-context-menu.png" width="300"><br><sub>context menu</sub> |
| <img src="screenshots/desktop-light/16-trends.png" width="300"><br><sub>trends</sub> | <img src="screenshots/desktop-light/17-trends-scrolled.png" width="300"><br><sub>trends scrolled</sub> | <img src="screenshots/desktop-light/18-weight-goal.png" width="300"><br><sub>weight goal</sub> |
| <img src="screenshots/desktop-light/19-trends-calendar.png" width="300"><br><sub>trends calendar</sub> | <img src="screenshots/desktop-light/20-settings.png" width="300"><br><sub>settings</sub> | <img src="screenshots/desktop-light/21-settings-scrolled.png" width="300"><br><sub>settings scrolled</sub> |
| <img src="screenshots/desktop-light/22-welcome-1.png" width="300"><br><sub>welcome 1</sub> | <img src="screenshots/desktop-light/23-welcome-5.png" width="300"><br><sub>welcome 5</sub> | <img src="screenshots/desktop-light/24-settings-account.png" width="300"><br><sub>settings account</sub> |
| <img src="screenshots/desktop-light/25-settings-account-email.png" width="300"><br><sub>settings account email</sub> | <img src="screenshots/desktop-light/26-settings-account-password.png" width="300"><br><sub>settings account password</sub> | <img src="screenshots/desktop-light/27-settings-account-two-factor.png" width="300"><br><sub>settings account two factor</sub> |
| <img src="screenshots/desktop-light/28-settings-account-passkeys.png" width="300"><br><sub>settings account passkeys</sub> | <img src="screenshots/desktop-light/29-settings-nutrition.png" width="300"><br><sub>settings nutrition</sub> | <img src="screenshots/desktop-light/30-settings-favorites.png" width="300"><br><sub>settings favorites</sub> |
| <img src="screenshots/desktop-light/31-settings-favorites-new.png" width="300"><br><sub>settings favorites new</sub> | <img src="screenshots/desktop-light/32-settings-language.png" width="300"><br><sub>settings language</sub> | <img src="screenshots/desktop-light/33-settings-units.png" width="300"><br><sub>settings units</sub> |
| <img src="screenshots/desktop-light/34-settings-timezone.png" width="300"><br><sub>settings timezone</sub> | <img src="screenshots/desktop-light/35-settings-display.png" width="300"><br><sub>settings display</sub> | <img src="screenshots/desktop-light/36-settings-ai.png" width="300"><br><sub>settings ai</sub> |
| <img src="screenshots/desktop-light/37-settings-data.png" width="300"><br><sub>settings data</sub> | <img src="screenshots/desktop-light/38-settings-api-tokens.png" width="300"><br><sub>settings api tokens</sub> | <img src="screenshots/desktop-light/39-settings-legal.png" width="300"><br><sub>settings legal</sub> |
| <img src="screenshots/desktop-light/40-settings-report.png" width="300"><br><sub>settings report</sub> | <img src="screenshots/desktop-light/41-settings-linked.png" width="300"><br><sub>settings linked</sub> | <img src="screenshots/desktop-light/42-person-day.png" width="300"><br><sub>person day</sub> |
| <img src="screenshots/desktop-light/43-person-sharing.png" width="300"><br><sub>person sharing</sub> | <img src="screenshots/desktop-light/44-admin.png" width="300"><br><sub>admin</sub> | <img src="screenshots/desktop-light/45-admin.png" width="300"><br><sub>admin</sub> |
| <img src="screenshots/desktop-light/46-admin-scrolled.png" width="300"><br><sub>admin scrolled</sub> |  |  |

</details>

<details><summary><b>Desktop · dark</b> (46 screens)</summary>

| | | |
|---|---|---|
| <img src="screenshots/desktop-dark/01-landing.png" width="300"><br><sub>landing</sub> | <img src="screenshots/desktop-dark/02-login.png" width="300"><br><sub>login</sub> | <img src="screenshots/desktop-dark/03-today.png" width="300"><br><sub>today</sub> |
| <img src="screenshots/desktop-dark/04-today-scrolled.png" width="300"><br><sub>today scrolled</sub> | <img src="screenshots/desktop-dark/05-today-other-day.png" width="300"><br><sub>today other day</sub> | <img src="screenshots/desktop-dark/06-month-calendar.png" width="300"><br><sub>month calendar</sub> |
| <img src="screenshots/desktop-dark/07-goal-adjust.png" width="300"><br><sub>goal adjust</sub> | <img src="screenshots/desktop-dark/08-add-sheet.png" width="300"><br><sub>add sheet</sub> | <img src="screenshots/desktop-dark/09-add-search.png" width="300"><br><sub>add search</sub> |
| <img src="screenshots/desktop-dark/10-add-basket.png" width="300"><br><sub>add basket</sub> | <img src="screenshots/desktop-dark/11-add-manual.png" width="300"><br><sub>add manual</sub> | <img src="screenshots/desktop-dark/12-today-after-log.png" width="300"><br><sub>today after log</sub> |
| <img src="screenshots/desktop-dark/13-entry-detail.png" width="300"><br><sub>entry detail</sub> | <img src="screenshots/desktop-dark/14-entry-detail-scrolled.png" width="300"><br><sub>entry detail scrolled</sub> | <img src="screenshots/desktop-dark/15-context-menu.png" width="300"><br><sub>context menu</sub> |
| <img src="screenshots/desktop-dark/16-trends.png" width="300"><br><sub>trends</sub> | <img src="screenshots/desktop-dark/17-trends-scrolled.png" width="300"><br><sub>trends scrolled</sub> | <img src="screenshots/desktop-dark/18-weight-goal.png" width="300"><br><sub>weight goal</sub> |
| <img src="screenshots/desktop-dark/19-trends-calendar.png" width="300"><br><sub>trends calendar</sub> | <img src="screenshots/desktop-dark/20-settings.png" width="300"><br><sub>settings</sub> | <img src="screenshots/desktop-dark/21-settings-scrolled.png" width="300"><br><sub>settings scrolled</sub> |
| <img src="screenshots/desktop-dark/22-welcome-1.png" width="300"><br><sub>welcome 1</sub> | <img src="screenshots/desktop-dark/23-welcome-5.png" width="300"><br><sub>welcome 5</sub> | <img src="screenshots/desktop-dark/24-settings-account.png" width="300"><br><sub>settings account</sub> |
| <img src="screenshots/desktop-dark/25-settings-account-email.png" width="300"><br><sub>settings account email</sub> | <img src="screenshots/desktop-dark/26-settings-account-password.png" width="300"><br><sub>settings account password</sub> | <img src="screenshots/desktop-dark/27-settings-account-two-factor.png" width="300"><br><sub>settings account two factor</sub> |
| <img src="screenshots/desktop-dark/28-settings-account-passkeys.png" width="300"><br><sub>settings account passkeys</sub> | <img src="screenshots/desktop-dark/29-settings-nutrition.png" width="300"><br><sub>settings nutrition</sub> | <img src="screenshots/desktop-dark/30-settings-favorites.png" width="300"><br><sub>settings favorites</sub> |
| <img src="screenshots/desktop-dark/31-settings-favorites-new.png" width="300"><br><sub>settings favorites new</sub> | <img src="screenshots/desktop-dark/32-settings-language.png" width="300"><br><sub>settings language</sub> | <img src="screenshots/desktop-dark/33-settings-units.png" width="300"><br><sub>settings units</sub> |
| <img src="screenshots/desktop-dark/34-settings-timezone.png" width="300"><br><sub>settings timezone</sub> | <img src="screenshots/desktop-dark/35-settings-display.png" width="300"><br><sub>settings display</sub> | <img src="screenshots/desktop-dark/36-settings-ai.png" width="300"><br><sub>settings ai</sub> |
| <img src="screenshots/desktop-dark/37-settings-data.png" width="300"><br><sub>settings data</sub> | <img src="screenshots/desktop-dark/38-settings-api-tokens.png" width="300"><br><sub>settings api tokens</sub> | <img src="screenshots/desktop-dark/39-settings-legal.png" width="300"><br><sub>settings legal</sub> |
| <img src="screenshots/desktop-dark/40-settings-report.png" width="300"><br><sub>settings report</sub> | <img src="screenshots/desktop-dark/41-settings-linked.png" width="300"><br><sub>settings linked</sub> | <img src="screenshots/desktop-dark/42-person-day.png" width="300"><br><sub>person day</sub> |
| <img src="screenshots/desktop-dark/43-person-sharing.png" width="300"><br><sub>person sharing</sub> | <img src="screenshots/desktop-dark/44-admin.png" width="300"><br><sub>admin</sub> | <img src="screenshots/desktop-dark/45-admin.png" width="300"><br><sub>admin</sub> |
| <img src="screenshots/desktop-dark/46-admin-scrolled.png" width="300"><br><sub>admin scrolled</sub> |  |  |

</details>
