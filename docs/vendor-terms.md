# Vendor terms, version 0.1

One small public file that says what a vendor offers and needs on an event day. Any site
or agent can read it and compare vendors.

Put `vendor-terms.json` next to your home page. Send it with
`Access-Control-Allow-Origin: *`, so other websites can read it. Everything in it is
public, so leave out prices, names and phone numbers.

```json
{
  "format": "vendor-terms/0.1",
  "id": "caterer",
  "name": "Your kitchen",
  "trade": "caterer",
  "page": "https://your-kitchen.example/",
  "updated": "2026-12-30",
  "unavailable": ["2027-02-28"],
  "needs": { "setup": 300, "minGuests": 200, "powerKw": 11 }
}
```

## Fields

| Field | Meaning |
| --- | --- |
| `format` | Always `vendor-terms/0.1`. Required. |
| `id` | A short lower-case name. Required. |
| `name`, `trade` | Your name, and `hall`, `caterer`, `decorator`, `photographer` or another trade. Required. |
| `page` | Your web address. |
| `updated` | The date you last changed the file. |
| `unavailable` | Dates you cannot take. If you leave the list out, readers are told to ask you. An empty list means that every date is free. |
| `demo` | `true` for a made-up vendor. |

All times are whole minutes. "The ceremony" is its start time.

| `provides` | Meaning |
| --- | --- |
| `opensBefore` | How long before the ceremony the doors open for vendors |
| `closesAfter` | How long after the event ends the doors close |
| `seats` | Seats for the ceremony |
| `diningSeats` | Dining seats in one sitting |
| `powerKw` | Power for all vendors together |
| `forbids` | What is not allowed, such as `"firecrackers"` |

| `needs` | Meaning |
| --- | --- |
| `setup` | Set-up time |
| `readyBefore` | How long before the ceremony the set-up ends |
| `packdown` | Packing-up time after the event |
| `minGuests`, `maxGuests` | The fewest and most guests you serve |
| `powerKw` | Power you use |
| `stageBefore` | How long before the ceremony you need the finished stage |
| `sitting` | Time for one dining sitting |
| `brings` | What you bring that a hall may forbid, in the same words |

Leave out what you do not know. A reader reports a missing field as a question and never
as a pass.

## Check your file

```shell
npm run check-terms -- https://your-site.example
```
