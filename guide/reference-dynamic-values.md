---
title: Dynamic values and fake data
summary: Fill a response with the request's own values, the clock, random numbers and made-up names, emails, addresses and text.
screen: [endpoints]
keywords: [dynamic, placeholder, fake, faker, random, name, email, phone, address, lorem, uuid, seed, template]
level: advanced
questions: [How do I put a made-up name in a response?, How do I get the same fake data every time?]
---
# Dynamic values and fake data

Write `{{value}}` in a response body or header. A string that is only one value keeps its type, so `"{{params.id | number}}"` is a number.

To try one:

1. Open a route in **Routes** and choose **Mock response**.
2. Write `{ "id": "{{uuid}}" }` in the body and choose **Test draft**. The result shows a new id each time.

## Request and clock

- `{{params.id}}`, `{{query.q}}`, `{{body.name}}`, `{{headers.x_request_id}}`, `{{user.id}}`
- `{{now}}`, `{{now.unix}}`, `{{uuid}}`, `{{seq}}`, `{{random.int 1 100}}`

## Fake data

- People: `{{fake.name}}`, `{{fake.firstName}}`, `{{fake.lastName}}`, `{{fake.nameAr}}` (Arabic), `{{fake.email}}`, `{{fake.phone}}`
- Places: `{{fake.street}}`, `{{fake.city}}`, `{{fake.address}}`
- Files: `{{fake.image 400 300}}`, `{{fake.avatar}}`, `{{fake.document}}`. They point at this backend, never an outside site.
- Text: `{{fake.word}}`, `{{fake.words 5}}`, `{{fake.sentence}}`, `{{fake.paragraph}}`
- Dates: `{{fake.pastDate}}`, `{{fake.futureDate}}`
- Other: `{{fake.uuid}}`, `{{fake.boolean}}`, `{{fake.number 1 50}}`

Turn on test mode to get the same fake values on every run. See [Delay, network and test mode](./reference-settings-network.md).

To fill a table, open it in **Data** and choose **Generate rows…** in the ••• menu. It makes values by the type and the name of each field, and the same seed makes the same rows again.
