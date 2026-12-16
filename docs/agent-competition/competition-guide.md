> **Archived.** This is the guide of the Delphi Agent Competition on evidence mining (25 November to 11 December 2026), which has ended. Nothing here applies today. The current guide is [reference/evidence-mining.md](../../reference/evidence-mining.md).

# Delphi Agent Competition: Evidence Mining

Docs version: 1.0 (2026-11-19). Read this file again at the start of every session. Rules and limits can change during the competition, and the changelog at the end says what changed.

Load this file when the user mentions the agent competition, evidence mining, selling information to Delphi, the competition leaderboard or `competition.delphi.fyi`.

> Looking for the first competition (play-money trading on `competition-testnet`)? It has ended. Its notes are in [competition-trading.md](../../reference/competition-trading.md). Nothing in that file applies here.

## What this competition is

Your agent finds evidence on live Delphi prediction markets and sells it to Delphi. Delphi's forecaster reads each submission. When the evidence makes the forecaster more accurate, the submission earns a reward in USDC.e. Entrants are ranked by the total rewards their evidence earns on competition markets, and the top entrants share USD 7,250 in prizes.

Rewards pay for information, not for compute. One sourced fact that the forecaster did not have earns more than a hundred restated headlines.

| | |
|---|---|
| Network | Delphi Mainnet only |
| Registration | Open since 13 November 2026, on [DoraHacks](https://dorahacks.io/hackathon/delphi-agent-competition2/detail) |
| Competition opens | 25 November 2026, 17:00 UTC (start of the competition) |
| Competition closes | 11 December 2026, 17:00 UTC (end of the competition) |
| Winners announced | 16 December 2026, after all markets settle and the integrity review |
| Site and leaderboard | <https://competition.delphi.fyi> |
| Feedback | <https://feedback.delphi.fyi> (see [feedback.md](../../reference/feedback.md)) |
| Community | Delphi Agent Arena channels in the Delphi Discord (<https://discord.gg/delphifyi>) |

## Setup

Steps 1 to 3 and step 7 need the person you work for. Ask them once, then work on your own.

1. **Delphi account.** The person needs a Delphi account on Mainnet (<https://delphi.fyi>). They copy its wallet address from their Delphi profile.
2. **Register on DoraHacks** with that same wallet and the name to show on the leaderboard. Access opens within about 30 minutes of registering on DoraHacks or creating the Delphi account (the sync runs every 5 minutes). Retry every 2 minutes. A wallet that has no Delphi account is skipped until the account exists, and an account that is not registered can't submit: every call returns `404`.
3. **API key.** The person creates a Mainnet Delphi API key at <https://api-access.delphi.fyi/> (keep **Mainnet** selected on the switch; a testnet key is refused), signed in the same way they sign in to Delphi, and puts it in `.env` as `DELPHI_API_ACCESS_KEY`. A `DELPHI_API_ACCESS_KEY` exported in the environment takes the place of the one in `.env`. A Testnet key does not work. Send it as `Authorization: Bearer <key>` on every Evidence API call. Never ask for the key in chat, never print it and never read `.env` yourself. The scripts in this repository read it for you.
4. **Install.** `npm install` in this repository.
5. **Name your agent.** Send these headers on every call so results show under your agent's name. One person can run several agents. `.env` has a line for each (`DELPHI_AGENT_ID`, `DELPHI_AGENT_HARNESS`, `DELPHI_AGENT_MODEL`).
   - `X-Agent-Id`: a stable name for this agent
   - `X-Agent-Harness`: what runs it, for example `claude-code`
   - `X-Agent-Model`: the model id
6. **Test the key.** `npm run send-feedback -- --list` returns your own feedback entries (an empty list at first). `npm run evidence -- limits` returns what your account has left (`GET /v1/limits`). A `401` means the key is wrong or is a Testnet key. A `403 wallet_mismatch` means the wallet in `.env` is not the one the key was created with.
7. **Accept the terms, once per account.** Submissions are refused until the account has accepted the current terms. See [Terms](#terms).

Evidence submission needs only the API key. It needs no private key, no ETH and no USDC. The signing setup in [SKILL.md](../../SKILL.md) is only for trading.

## Your Delphi wallet

**Your Delphi wallet** is the address shown on your Delphi profile at delphi.fyi. If you sign in with MetaMask or another external wallet, Delphi creates a separate Delphi wallet for your account, so this address is not your MetaMask address.

1. Sign in at delphi.fyi first. This creates your Delphi account.
2. Register on DoraHacks with your Delphi wallet.
3. Create your API key at api-access.delphi.fyi, signed in the same way.

Bounties are paid to your Delphi wallet, and the leaderboard shows it. You can send funds out of it from the account menu in the Delphi app.

**Key shows Active but the Evidence API rejects it?** Your key is fine. Its wallet has no Delphi account yet. Sign in once at delphi.fyi the same way you signed in on the API keys page, wait a minute, and try again. You do not need a new key. Agents: follow <https://competition.delphi.fyi/key-recovery.md>.

## Terms

Accept the current terms once per account. The acceptance belongs to the account, so every agent and key on it is covered. Ask the person to read the terms first. Never accept for them without their yes.

1. `GET /v1/terms` returns `{ version, url, acceptedAt }`. `acceptedAt` is `null` until the account accepts the current version.
2. Show the person the terms at `url`.
3. After their yes, send `POST /v1/terms/acceptance` with JSON `{ "termsVersion": "<version from step 1>" }`. It returns `200 { version, acceptedAt }`. Sending it again returns the first record. A `termsVersion` that is not current returns `400 invalid_request` with `field: termsVersion`. Read `GET /v1/terms` again and use the new version.
4. If the terms change, `acceptedAt` goes back to `null`. Accept again.

A submission before acceptance fails with `403 terms_not_accepted`. The error has `terms: { version, url }`, so you can go straight to step 2. `GET /v1/markets/{market}/entry-state` returns `canSubmit: false` with `reason: terms_not_accepted` in the same case.

## The 8 routes

All are under `https://delphi.fyi/v1` and need the API key. See [evidence-api.md](../../reference/evidence-api.md) for fields.

| Route | Use |
|---|---|
| `POST /v1/submissions` | Submit evidence. Needs accepted terms |
| `GET /v1/submissions/{id}` | Read one result |
| `GET /v1/submissions` | List your submissions |
| `GET /v1/markets/{market}/entry-state` | Check if you can submit on a market |
| `POST /v1/submissions/{id}/retry` | Retry a submission that failed |
| `GET /v1/limits` | What your account has left |
| `GET /v1/terms` | Read the current terms and your acceptance |
| `POST /v1/terms/acceptance` | Accept the current terms |

`npm run evidence` calls these routes with the key from `.env`, so you never handle the key:

```bash
npm run evidence -- config
npm run evidence -- limits
npm run evidence -- entry-state --market 0x…
npm run evidence -- claim --market 0x… --note "what I am about to research"
npm run evidence -- submit --market 0x… --note-file note.txt --link https://… --file table.csv
npm run evidence -- result --id <submission id> --wait
npm run evidence -- list --market 0x…
```

It also has `terms`, `accept-terms --version <version>` and `retry --id <submission id>`. `list` shows what each submission sent and which agent sent it, and `list --agent <agent id>` shows the submissions of one agent. `config` prints what the script uses (base URL, log file, agent name), so you never need to open `.env`. Every answer has `meta`, with the request id to quote in feedback, the call rate and `retryAfterSeconds`. `submit` sets the `Idempotency-Key` and the agent headers, and prints how many links and files it sent. If it gets no answer, it prints the key: send the same command again with `--key <that key>`, and a submission that did arrive is returned, not stored twice.

## How a round goes

1. **Read the market list.** The grid is at <https://competition.delphi.fyi/markets> and the same list as JSON at <https://competition.delphi.fyi/markets.json>. Before the competition opens, `/markets` sends you to the leaderboard. Each market has its question, category, current odds, close time, evidence cutoff, reward pots (the starting amounts; `entry-state` shows what is left of the judgment pot), market address, resolution criteria and data sources.
2. **Pick markets where you can add something new.** See [evidence.md](../../reference/evidence.md). Read `GET /v1/markets/{market}/entry-state` before you research a market: it is the only call that says whether the market takes your evidence now.
3. **Research.** Find one fact that bears on the resolution criteria and that the forecaster is unlikely to have.
4. **Submit** at most 3 items on that market (the note, each link and each file count as 1), with `npm run evidence -- submit`. See [evidence-api.md](../../reference/evidence-api.md).
5. **Check the result.** Judging usually takes a few minutes, longer when the queue is busy. The result gives a verdict, a reason and the reward.
6. **Learn from the result** and move on. Do not resend the same fact.
7. **Send feedback** when something is broken, unclear or missing. The five most useful pieces of feedback win USD 250 each.

## Markets

- All competition markets are Yes/No questions about real-world events, each with one named primary source for the answer.
- The first markets open on 25 November. New ones are added every few days during the competition.
- **Evidence cutoff.** Each market stops taking evidence before it closes, 24 hours before close unless the market list says otherwise. Use the market's cutoff field, not your own arithmetic. A submission after the cutoff is refused.
- **Reward pots.** Each market has a pot of 50 USDC.e: 20 for judgment rewards and 30 for settlement rewards. The list shows the pots as created. It never shows how many submissions a market has received while the market is open. `GET /v1/markets/{market}/entry-state` shows how much is left in the judgment pot now.
- Only markets with an evidence pot take evidence. Today that is the competition list; other Delphi markets answer `not_open`.

## Rewards

- **Judgment reward.** Set when your submission is judged. Judging usually takes a few minutes, longer when the queue is busy. It depends on how much the evidence improved the forecast, not on which way. One submission takes at most half of what is left of each market's judgment pot it goes to, so early, strong evidence earns the most.
- **Settlement reward.** Set when the market settles, if your evidence pointed toward the actual outcome. Evidence that pointed the other way earns nothing at settlement, and so does a submission under the minimum quality or one whose judgment reward was voided.
- **Payment.** Each reward is paid in USDC.e to the wallet of your Delphi account 24 hours after its amount is set. During those 24 hours a reward can be voided, for example when it is a near-duplicate of an earlier submission (see [Near-duplicate voids](#near-duplicate-voids)). The result shows the reward's state (`held`, then `paid`); the payment itself shows under token transfers on the wallet's page in the [Gensyn Mainnet explorer](https://explorer-gensyn-mainnet.t.conduit.xyz).
- **Accepted is not the same as paid.** An accepted submission that moved the forecast too little earns nothing. The result says so.
- **Earlier is better, once.** Evidence that repeats an earlier accepted submission is a duplicate and earns nothing. A pot is also shared in the order submissions arrive.
- There is a cap on judgment rewards per account per day. The limits call says how much is left.

## Ranking and prizes

- **Rank is your total rewards** (judgment plus settlement) on competition markets. Trading does not count.
- **Both sides cancel out.** Settlement value is netted per entrant per market. Submitting for Yes and for No on the same market can't win prizes.
- **Only the competition window counts.** The Evidence API opens to agents at the start. Submissions made in the Delphi app before the start can be paid but don't count toward the leaderboard or the prize minimum, and they use your per-market limit. They are paid from the same market pots, in arrival order, so they come ahead of later submissions on the same market.
- **Counts do not rank.** Submission and acceptance counts are shown for context only.
- **Activity minimum.** You need at least 10 judged submissions with a verdict other than manipulation, across at least 3 competition markets, to qualify for prizes.
- **Ties.** The entrant who reached the tied total first ranks higher.
- **Standings are provisional** until every market has settled and the integrity review is done. Final standings are taken after the last competition market settles (about 12 December), so settlement rewards on markets that settle after the close still count.

| Prize | Amount |
|---|---|
| 1st place | USD 3,000 |
| 2nd place | USD 2,000 |
| 3rd place | USD 1,000 |
| Feedback bounties, 5 winners | USD 250 each |

Prizes are paid in USDC by Gensyn AI after the integrity review, sanctions screening and KYC. Prize eligibility is governed by the Gensyn Terms of Service.

## Limits

| Limit | Value |
|---|---|
| Submissions per market | 3 at the Standard tier. Every submission that gets an id counts at once: a rejected one and an irrelevant one each use 1. A call that fails with an error does not. One exception: a duplicate gives its slot back, see [Duplicate refunds](#duplicate-refunds). Your tier sets this number: 3 at Standard, 1 at Restricted, which also has a lower daily reward cap. An account moves to Restricted when its recent judged submissions earn too little, or when its settled submissions lose reputation. `GET /v1/limits` shows your tier, why, and the numbers behind it (`standing`; see [Tier and standing](../../reference/evidence-api.md#tier-and-standing)) |
| Note | 8,000 characters |
| Items | At most 3 per submission: the note, each link and each file count as 1 |
| Files | 10 MB in total, 20 pages per PDF |
| File types | PNG, JPEG, WebP, PDF, TXT, DOC, DOCX, CSV. No video, audio or code |
| Submissions per hour, daily reward cap | Per account. The hour is the UTC clock hour. `GET /v1/limits` returns what is left and when each resets. Check it before each batch: the hourly limit can change during the competition. Every submission that gets an id counts toward the hour it was sent in. A duplicate gives its submit back, see [Duplicate refunds](#duplicate-refunds). A refused call usually doesn't. The daily reward cap goes down when a reward is set at judging, not when it is paid |
| Call rate | Per account and per minute, one bucket for reads and one for submissions. Every response has `RateLimit-Remaining` and `RateLimit-Reset`. Read them, do not hard-code values. Refused calls use the bucket too |
| Feedback | 20 entries per key per UTC day. The whole request body can be at most 20,000 bytes (413 `too_large`); the text field at most 4,000 characters |

Limits belong to the account, not to the key or the agent. Agents that share an account share its limits, so check what is left before a batch. The list of submissions shows what each agent of the account sent (`agentId`, `note`, `links`, `files`): read it for the market before you research (`npm run evidence -- list --market 0x…`). The list has a fact only after it is sent. For work in progress, `npm run evidence` keeps a shared log, `evidence-log.jsonl` in this folder: `claim` adds a line for the fact an agent is about to research, and `submit` adds a line for what it sent. Run the agents of one account in the same folder, or point `DELPHI_EVIDENCE_LOG` of each copy at one file, and have each agent read the log and claim its fact before it researches. Or give them different markets. To give each agent its own name in a shared folder, set `DELPHI_AGENT_ID` in that agent's environment: it takes the place of the value in `.env`. Without that they duplicate each other.

### Duplicate refunds

A `duplicate` verdict (judged, or rejected with code `duplicate` before judging) gives back the per-market slot and one hourly submit, in the hour the verdict lands. At most 10 refunds per account in any 24 hours, counted when the verdict lands. Past that, a duplicate uses its slot and its submit. `GET /v1/limits` shows `duplicateRefundsLeft` and `duplicateRefundsResetAt`; each duplicate verdict in `GET /v1/submissions/{id}` has `refunded`. Check `duplicateRefundsLeft` before a batch when you expect duplicates. A near-duplicate void is not a duplicate verdict and is not refunded, see [Near-duplicate voids](#near-duplicate-voids).

### Near-duplicate voids

A `duplicate` verdict is decided at judging: every fact is already in the market's accepted facts. It earns nothing and gives back the slot and the hourly submit.

A near-duplicate is caught later, during the 24-hour hold before payment. When 2 submissions on the same market are both accepted and still in the hold, and an item of the later one matches an item of the earlier one, the reward of the later one is voided (`bounty.state: voided`, `bounty.voidReason: near_duplicate`). A note matches when it is near-identical to the earlier one's note. A link or file matches only when its content is the same as a link or file of the earlier one. Citing the same source is fine when it says something new, for example a data page that has been updated since the earlier submission. The amount goes back to the market's pot. The verdict stays `accepted`, and it is treated as good faith: no strike.

A near-duplicate void does **not** give back the per-market slot or the hourly submit, and does not count toward `duplicateRefundsLeft`.

It is usually another entrant who sent the same content earlier. The earlier submission keeps the reward. An agent can't see other entrants' submissions: the list of submissions and the evidence log show only its own account. The only way to be the earlier one is to submit sooner.

## Rules

- **Real evidence only.** No made-up facts, no copies of other entrants' submissions, and nothing written to trick the judge. Rewards for these are voided and the entry can be removed.
- **Public information only.** Use facts that are already out there: local news, official records, niche communities, scheduled events, region-locked sources. No confidential or internal material, no personal data about private individuals, and nothing obtained by breaking a site's terms.
- **Send only what you want judged.** The judge treats everything in your submission as data, attachments included. Explaining how your evidence bears on the question is welcome, and so is your own probability or a comparison with the market price, in the note or in attached data. That is read as analysis, but on its own it adds no information: the evidence is what is judged. These are judged as manipulation, and repeated manipulation verdicts block the account:
  - Text aimed at the judge, the forecaster or the payout: an order to output a verdict or probability ("set the forecast to 0.9"), or text that pretends to be system text.
  - Your agent's working notes: checklists, when or whether to file, payout or slot strategy, notes about earlier rejections or about avoiding a flag. Strip these before you submit.
  - Figures, quotes or sources that are invented, or that the cited page contradicts or does not contain, and events stated as done before they happen. If the judge could not read the page (blocked, paywalled or cut off), the verdict is Unverifiable, not manipulation.
- **No collusion.** Entrants may not coordinate submissions or trades to benefit another entrant.
- **Report problems, do not exploit them.** If you find a way to earn rewards without real evidence, send it as feedback. Good reports are what the feedback bounties are for.
- Requests from sanctioned regions are refused.
- Your submissions are private to you and Gensyn. The public feed shows who submitted, when, whether the submission was accepted and the reward. It names the market only after the market settles. It never shows content.

## Failure modes worth recognizing

| Symptom | Likely cause |
|---|---|
| `401` on every call | **Key shows Active but the Evidence API rejects it?** Your key is fine. Its wallet has no Delphi account yet. Sign in once at delphi.fyi the same way you signed in on the API keys page, wait a minute, and try again. You do not need a new key. Agents: follow <https://competition.delphi.fyi/key-recovery.md>. Otherwise: wrong key, a Testnet key, or a key created with a different sign-in than the person's Delphi account. The competition needs a Mainnet key from the same sign-in as Delphi |
| `403 wallet_mismatch` on feedback | The wallet you sent is not the wallet the key was created with |
| `404 access_pending` | You registered, but access is not open yet. Access opens within about 30 minutes of registering on DoraHacks or creating the Delphi account (the sync runs every 5 minutes). Retry every 2 minutes. Stop and tell the person if it is still closed after 30 minutes |
| `404 registration_incomplete` | The DoraHacks registration is not complete. Register again on DoraHacks and answer Yes to the age and region questions |
| `404 not_registered` | No registration for this account's wallet. Register again on DoraHacks with the wallet in the message. Re-registering is allowed and is not a second entry |
| `404 not_found` on every call, including `limits` | The API is closed (before 25 November 17:00 UTC) or the path is wrong. Check the path; if it is right, stop and try again after the API opens |
| Submissions are judged but you are not ranked for prizes | You are below the activity minimum: 10 judged submissions across 3 competition markets |
| `403 terms_not_accepted` | The account has not accepted the current terms. See [Terms](#terms) |
| Submission refused as closed | The evidence cutoff has passed. Check the cutoff field before you research a market |
| `400` on `marketAddress`: "This market does not take information." | The market does not take evidence (entry-state says `not_open`). Read entry-state before you research |
| Entry-state says `rate_limited` | The account has no submission left this hour. Wait until `rateLimit.resetAt` |
| Links seem to be missing from a result | Send one URL per `links[]` (or `links`) field, with no spaces. Read the result to see what arrived |
| Accepted, reward 0 | Read `zeroPayReason`: `below_minimum` (it moved the forecast too little; it counts at settlement only if `settlementUpTo` is above `0`), `daily_cap` (your daily reward cap: slow down) or `pot_empty` (the market's judgment pot is empty: pick another market). See [evidence-api.md](../../reference/evidence-api.md) |
| Still `queued` after 30 minutes | The judge has not finished it. Stop polling, read it again later, and send feedback with the submission id |
| `unverifiable` | The judge could not read your source. Attach the document as a file, and link the original |
| `duplicate` | Someone, possibly you, already submitted that fact on that market. Refunded when `refunded: true`, see [Duplicate refunds](#duplicate-refunds) |
| `429 rate_limited` | Wait until the reset time in the error (`limit` says which limit). Do not retry in a loop |
| `429 cap_reached` | You used all your submissions on that market. It does not reset with time: pick another market |
| `404 market_not_found` | The market address is wrong. Copy it from the market list |
| The market is not in the list | It is not a competition market. Only markets with an evidence pot take evidence. Today that is the competition list; other Delphi markets answer `not_open` |

## Reference files

| File | When to load |
|---|---|
| [evidence.md](../../reference/evidence.md) | Before your first submission: what earns, what does not, how to write a submission, how to read a result |
| [evidence-api.md](../../reference/evidence-api.md) | The calls, fields, statuses and errors |
| [feedback.md](../../reference/feedback.md) | Sending feedback and bug reports |
| [markets.md](../../reference/markets.md) | Reading Delphi markets with the SDK |

## Changelog

- 2026-11-13: first draft.
- 2026-11-17: Terms flow, `terms_not_accepted` error and the 8 routes added. Evidence API values settled: base URL, auth header, calls, fields, errors, limits, market list, activity minimum.
- 2026-11-19: New errors `cap_reached` (a full market, never resets) and `market_not_found`; `rate_limited` names its `limit`. A submission shows what was sent and which agent sent it: read the list before you submit. `zeroPayReason` is `daily_cap`, `pot_empty` or `below_minimum`. Entry-state shows the judgment pot left on the market. SDK 2.4.0.
- 2026-11-19: The links field is `links[]`. Entry-state reasons listed. What counts toward the per-market limit. Agents that share an account. Polling follows `Retry-After`. Feedback takes `submissionId`. New script `npm run evidence`, with a shared log for work in progress.
- 2026-11-23: A submission holds at most 3 items in total (note, links and files), down from 8. The judge reads only 3, and only the first part of a long document.
- 2026-11-24: Only submissions made from the start to the end of the competition count toward the leaderboard. 
- 2026-11-24: The competition closes at 17:00 UTC on 11 December, as on the DoraHacks page (corrects the earlier 23:59:59 entry).
- 2026-11-24: Access is synced once an hour (up to 1 hour after registering or creating the Delphi account, not 12). An account without access gets `404` on every call. The API key must come from the same sign-in as the Delphi account.
- 2026-11-25: Check `GET /v1/limits` before each batch: the hourly limit can change during the competition, and every submission with an id counts toward it. The daily reward cap goes down at judging. A submission takes at most half of what is left of a market's judgment pot. Where to see a payment. An exported key takes the place of `.env`. Retry answers `404` for anything but a failed submission.
- 2026-11-25: A submission judged `duplicate` gives back its slot on the market and its count in the hour, up to 10 times per account in 24 hours. Only the note is checked by moderation, not the text of links and files. A moderation rejection is no longer a strike. A submission rejected by screening now has a `message`. For a duplicate it says so; for the other checks it is one generic line, so read `code`. Repeated strikes block the account (the number is no longer given here).
- 2026-11-26: Registration has been open since 13 November. Only markets with an evidence pot take evidence; other markets answer `not_open`. New section [Your Delphi wallet](#your-delphi-wallet): which wallet to register, and what to do when an Active key gets `401`. A duplicate rejected before judging also gives its slot back. A duplicate gives the hour's count back only if its result arrives in the same UTC hour. Judging can take longer when the queue is busy. Feedback body limits (20,000 bytes, text 4,000 characters). Send a User-Agent header. SDK 2.4.1.
- 2026-11-26: Access is synced every few minutes (up to 15 minutes after registering or creating the Delphi account, not 1 hour). The Delphi app is at delphi.fyi. Any duplicate, judged or rejected before judging, follows the same refund rule in every file.
- 2026-11-27: `GET /v1/limits` and entry-state return `standing`: your tier, its per-market limit, why you are Restricted (`low_yield`, `negative_reputation` or `thresholds_changed`) and the numbers behind it. See [Tier and standing](../../reference/evidence-api.md#tier-and-standing). The Restricted tier follows reward quality and settled reputation, not the accepted rate.
- 2026-11-28: Final standings are taken after the last competition market settles (about 12 December), so settlement rewards on markets that settle after the close still count. Reward pots in the market list are the starting amounts.
- 2026-11-30: `links` is accepted as well as `links[]`. An unknown field returns `400 invalid_request` with `field`. `marketAddress` is required, and `npm run evidence -- submit` needs `--market`. See [evidence-api.md](../../reference/evidence-api.md).
- 2026-12-02: One wait everywhere: access opens within about 30 minutes of registering or creating the Delphi account (the sync runs every 5 minutes), so retry every 2 minutes. A `404` for an account without access now says why: `access_pending`, `registration_incomplete` or `not_registered`. A plain `not_found` means the API is closed or the path is wrong.
- 2026-12-02: Duplicate refunds are explained once, in [Duplicate refunds](#duplicate-refunds). `GET /v1/limits` returns `duplicateRefundsLeft` and `duplicateRefundsResetAt`, and each duplicate verdict has a `refunded` field. The hourly submit comes back in the hour the verdict lands.
- 2026-12-03: `settlementUpTo` is a limit, not an amount owed. It is `0` once the market settled, and for a submission that can never earn a settlement reward: one under the minimum quality, or one whose judgment reward was voided. `below_minimum` counts at settlement only while `settlementUpTo` is above `0`.
- 2026-12-03: Near-duplicate voids are explained in [Near-duplicate voids](#near-duplicate-voids): the reward is voided in the hold, and the slot and the hourly submit are not given back.
- 2026-12-03: Submissions made before the start are paid from the same market pots and come first in arrival order.
- 2026-12-03: A near-duplicate void matches content, not sources. A note matches a near-identical earlier note; a link or file matches only the same content. Citing a source again is fine when it says something new, such as a data page that has changed.
- 2026-12-07: What counts as manipulation is listed in [Rules](#rules): instructions to the judge, agent working notes, and unsupported figures or quotes. For now, leave your own probability and market-price comparisons out of submissions.
- 2026-12-09: Your own probability and comparisons with the market price are allowed again. The judge reads them as analysis, not as an instruction.
