# WhatsApp alerts

Brands and creators turn alerts on in Settings by giving their WhatsApp number. The code is `backend/app/whatsapp.py`.

| Who | Hears about |
|---|---|
| Brand | A creator applies, accepts, asks for another price, declines, cancels, sends a post, confirms payment, or writes a message |
| Creator | A brand sends an offer, answers, asks for changes, approves, reports sales, cancels, or writes a message; and a new open campaign that fits them |

- A run of messages is one alert until the person opens the chat. Nothing is sent for a message while they have the chat open.
- A creator hears about each campaign once, and about 3 new campaigns a day at most.
- Alerts never include what was typed. A creator the brand hasn't unlocked shows as "Riddhi S.".
- Everything still appears under the bell, with or without WhatsApp.

## Turning it on

1. In Meta Business Manager, add WhatsApp to our Meta app, verify the business, add a payment method, and add a phone number that isn't used in the WhatsApp app.
2. Create the three templates below in WhatsApp Manager. Language **English** (`en`), names exactly as written. Wait until all are approved.
3. Create a system user with a permanent token that has `whatsapp_business_messaging`. Set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID` (the number's id, not the number) on Render.
4. Turn alerts on in Settings for one brand and one creator login, send an offer, and answer it.

Until both values are set nothing is sent or saved up, and Settings says "Coming soon". If Meta later refuses our token or a template, admins get an alert.

## Templates

Each has one button: type **Visit website**, **dynamic** URL. Put the address below; Meta adds `{{1}}` at the end.

**`brand_deal_update`**, category Utility

> Update on your campaign "{{1}}" on Creolytics. {{2}}: {{3}}. Open Creolytics to see the details and reply.

Button "Open": `https://www.creolytics.in/app/messages?deal={{1}}`. Samples: Diwali sarees, Riddhi Shah, Accepted ₹18,000. Link sample: dl_1a2b3c4d5e6f

**`creator_deal_update`**, category Utility

> Update on the campaign "{{1}}" on Creolytics. {{2}}: {{3}}. Open Creolytics to see the details and reply.

Button "Open": `https://creators.creolytics.in/messages?deal={{1}}`. Samples: Diwali sarees, Nykaa, Offered ₹18,000. Link sample: dl_1a2b3c4d5e6f

**`creator_new_campaign`**, category Marketing

> A new campaign on Creolytics fits your profile: "{{1}}" by {{2}}. It pays {{3}} and you can apply until {{4}}. You can turn these alerts off in Settings.

Button "See campaign": `https://creators.creolytics.in/campaigns?campaign={{1}}`. Samples: Diwali sarees, Nykaa, up to ₹30,000, 30 Dec 2026. Link sample: cmp_1a2b3c4d5e6f

## Not built

Checking the number with a code, delivery and read receipts, replies sent on WhatsApp (including "stop"), a timer for retries (a failed alert goes out with the next one, within a day), numbers outside India.
