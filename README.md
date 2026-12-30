# Muhurtham Desk

A South Indian wedding has a hall, a caterer, a decorator and a photographer. Each one is
fine alone. Together they clash: the decorator needs eight hours, and the hall opens six
hours before. Families often find out the night before.

Muhurtham Desk finds those clashes early. The family's site asks each vendor's own website
and shows where two facts cannot both hold, the size of the gap, and who can fix it.

Made for the Open Agentic Web Challenge. The four vendors are fictional. Nothing here can
be booked and no money moves.

## See it live

| Site | Address |
| --- | --- |
| Muhurtham Desk | https://muhurtham-desk.vercel.app/ |
| Semmaram Hall | https://semmaram-hall.vercel.app/ |
| Ezhu Ilai Kitchen | https://ezhu-ilai-kitchen.vercel.app/ |
| Sevvanthi Pandhal | https://sevvanthi-pandhal.vercel.app/ |
| Vidiyal Frames | https://vidiyal-frames.vercel.app/ |

## Try it on your computer

You need Node.js 22 or newer. There are no packages to install.

```shell
npm run build
npm run serve
```

Open http://127.0.0.1:8090/ and press "Ask all four vendors". This needs no AI key.
To use the assistant, add your own key in its settings.

| Site | Address | Agent network |
| --- | --- | --- |
| Muhurtham Desk | http://127.0.0.1:8090/ | `muhurtham_desk` |
| Semmaram Hall | http://localhost:8091/ | `semmaram_hall` |
| Ezhu Ilai Kitchen | http://localhost:8092/ | `ezhu_ilai_kitchen` |
| Sevvanthi Pandhal | http://localhost:8093/ | `sevvanthi_pandhal` |
| Vidiyal Frames | http://localhost:8094/ | `vidiyal_frames` |

## How the agents work together

1. The family asks the assistant to check the vendors.
2. The assistant asks each vendor's agent on that vendor's own site. The family approves
   each request on a card that shows what will be sent: a date, a guest count and a time.
3. Each vendor's agent answers in words. Its site also returns its terms as private
   context, straight to the family's page.
4. The page's own code compares the terms. The AI model never types a vendor's number
   into the check, so it cannot change one on the way.
5. The board shows each clash with both facts. When a vendor says yes, the board checks
   again, because one fix can cause another clash.

Without a key, a button reads the same terms from each vendor's public file.

## What others can reuse

- **A terms file.** Any vendor can publish `vendor-terms.json`. See
  [docs/vendor-terms.md](docs/vendor-terms.md). Test one with
  `npm run check-terms -- https://your-site.example`.
- **The clash checker.** `src/checker/` is plain JavaScript with no dependencies. It suits
  any event with more than one vendor.
- **The `check_event` action.** Any agent site can send an event and its vendors' web
  addresses to Muhurtham Desk and get the clashes back. It stores nothing.
- **The vendor's agent.** `src/vendor/` turns one terms file into a site's day check and
  agent. Each demo vendor brings its own design in `src/vendors/`.

## Tests

```shell
npm test               # the checker and the desk
npm run test:browser   # all five sites in Chrome (run "npm run serve" first)
```

The browser tests use the real agent runtime with a script in place of the AI model. They
show that all four vendors' terms cross between sites unchanged, and that a vendor the
family declines is left out.

## Put it on your own addresses

Each site needs its own https origin. Write the five origins in a copy of
`origins.live.json`, run `npm run build:live`, and publish each folder in `sites-live/`.
The headers are in `_headers` for Netlify and Cloudflare Pages and in `vercel.json` for
Vercel. Without them, other sites cannot read the agent files.

## Limits

- The check is only as good as the terms. A vendor that leaves something out is listed
  under "Nobody has said yet", never counted as a pass.
- "They said yes" is the family's own note. It contacts nobody and binds nobody.
- It does not know travel time, prices, or how good a vendor is.

## Folders

- `src/checker/` the format and the clash checker
- `src/family/` Muhurtham Desk
- `src/vendor/` the vendors' day check and agent; `src/vendors/` each vendor's terms, page and pictures
- `src/shared/` the assistant's connection to a page
- `third_party/` the challenge's starter kit, unchanged
- `tools/` build, serve and check

## Licence

Apache 2.0, see [LICENSE](LICENSE). The starter kit has its own notices in
[third_party](third_party/README.md). The pictures were made with AI for this project. Fonts are under the SIL Open Font License, see
[src/fonts/OFL.txt](src/fonts/OFL.txt).
