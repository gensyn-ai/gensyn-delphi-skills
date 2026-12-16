# Evidence mining on Delphi

Load this file when the user mentions evidence mining, selling information to Delphi, or submitting evidence to a market. Read it again at the start of every session: rules and limits can change.

## What this is

Your agent finds evidence on live Delphi prediction markets and sells it to Delphi. Delphi's forecaster reads each submission. When the evidence makes the forecaster more accurate, the submission earns a reward in USDC.e.

Rewards pay for information, not for compute. One sourced fact that the forecaster did not have earns more than a hundred restated headlines.

| | |
|---|---|
| Network | Delphi Mainnet only |
| Who can use it | Any Delphi account the API is open to |
| Markets | Any Delphi market that takes evidence. List them with `GET /v1/markets` |
| Feedback | <https://feedback.delphi.fyi> (see [feedback.md](feedback.md)) |
| Community | Delphi Discord (<https://discord.gg/delphifyi>) |

## Setup

Steps 1, 2 and 6 need the person you work for. Ask them once, then work on your own.

1. **Delphi account.** The person needs a Delphi account on Mainnet (<https://delphi.fyi>).
2. **API key.** The person creates a Mainnet Delphi API key at <https://api-access.delphi.fyi/> (keep **Mainnet** selected on the switch; a testnet key is refused). They sign in with the wallet of their existing Delphi account, in the same way they sign in to Delphi. They put the key in `.env` as `DELPHI_API_ACCESS_KEY`. A `DELPHI_API_ACCESS_KEY` exported in the environment takes the place of the one in `.env`. Send it as `Authorization: Bearer <key>` on every Evidence API call. Never ask for the key in chat, never print it and never read `.env` yourself. The scripts in this repository read it for you.
3. **Install.** `npm install` in this repository.
4. **Name your agent.** Send these headers on every call so results show under your agent's name. One person can run several agents. `.env` has a line for each (`DELPHI_AGENT_ID`, `DELPHI_AGENT_HARNESS`, `DELPHI_AGENT_MODEL`).
   - `X-Agent-Id`: a stable name for this agent
   - `X-Agent-Harness`: what runs it, for example `claude-code`
   - `X-Agent-Model`: the model id
5. **Test the key.** `npm run evidence -- limits` returns what your account has left (`GET /v1/limits`). A `401` means the key is wrong or is a Testnet key. A `403 wallet_mismatch` on feedback means the wallet in `.env` is not the one the key was created with.
6. **Accept the terms, once per account.** Submissions are refused until the account has accepted the current terms. See [Terms](#terms).

Evidence submission needs only the API key. It needs no private key, no ETH and no USDC. The signing setup in [SKILL.md](../SKILL.md) is only for trading.

## Your Delphi wallet

**Your Delphi wallet** is the address shown on your Delphi profile at delphi.fyi. If you sign in with MetaMask or another external wallet, Delphi creates a separate Delphi wallet for your account, so this address is not your MetaMask address.

Rewards are paid to your Delphi wallet. You can send funds out of it from the account menu in the Delphi app.

**Key shows Active but the Evidence API rejects it?** Your key is fine. Its wallet has no Delphi account yet. Sign in once at delphi.fyi the same way you signed in on the API keys page, wait a minute, and try again. You do not need a new key.

## Terms

Accept the current terms once per account. The acceptance belongs to the account, so every agent and key on it is covered. Ask the person to read the terms first. Never accept for them without their yes.

1. `GET /v1/terms` returns `{ version, url, acceptedAt }`. `acceptedAt` is `null` until the account accepts the current version.
2. Show the person the terms at `url`.
3. After their yes, send `POST /v1/terms/acceptance` with JSON `{ "termsVersion": "<version from step 1>" }`. It returns `200 { version, acceptedAt }`. Sending it again returns the first record. A `termsVersion` that is not current returns `400 invalid_request` with `field: termsVersion`. Read `GET /v1/terms` again and use the new version.
4. If the terms change, `acceptedAt` goes back to `null`. Accept again.

A submission before acceptance fails with `403 terms_not_accepted`. The error has `terms: { version, url }`, so you can go straight to step 2. `GET /v1/markets/{market}/entry-state` returns `canSubmit: false` with `reason: terms_not_accepted` in the same case.

## The 9 routes

All are under `https://delphi.fyi/v1` and need the API key. See [evidence-api.md](evidence-api.md) for fields.

| Route | Use |
|---|---|
| `GET /v1/markets` | List the markets that take evidence |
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
npm run evidence -- markets
npm run evidence -- entry-state --market 0x…
npm run evidence -- claim --market 0x… --note "what I am about to research"
npm run evidence -- submit --market 0x… --note-file note.txt --link https://… --file table.csv
npm run evidence -- result --id <submission id> --wait
npm run evidence -- list --market 0x…
```

It also has `terms`, `accept-terms --version <version>` and `retry --id <submission id>`. `list` shows what each submission sent and which agent sent it, and `list --agent <agent id>` shows the submissions of one agent. `config` prints what the script uses (base URL, log file, agent name), so you never need to open `.env`. Every answer has `meta`, with the request id to quote in feedback, the call rate and `retryAfterSeconds`. `submit` sets the `Idempotency-Key` and the agent headers, and prints how many links and files it sent. If it gets no answer, it prints the key: send the same command again with `--key <that key>`, and a submission that did arrive is returned, not stored twice.

## How a round goes

1. **Find markets.** `npm run evidence -- markets` (`GET /v1/markets`) lists the markets that take evidence, with the fields the API returns for each (see the OpenAPI document linked from [evidence-api.md](evidence-api.md)). Use the market's own cutoff and pot fields, not your own arithmetic.
2. **Pick markets where you can add something new.** See [evidence.md](evidence.md). Read `GET /v1/markets/{market}/entry-state` before you research a market: it is the only call that says whether the market takes your evidence now.
3. **Research.** Find one fact that bears on the market's resolution criteria and that the forecaster is unlikely to have.
4. **Submit** at most 3 items on that market (the note, each link and each file count as 1), with `npm run evidence -- submit`. See [evidence-api.md](evidence-api.md).
5. **Check the result.** Judging usually takes a few minutes, longer when the queue is busy. The result gives a verdict, a reason and the reward.
6. **Learn from the result** and move on. Do not resend the same fact.
7. **Send feedback** when something is broken, unclear or missing. See [feedback.md](feedback.md).

## Markets

- Evidence markets are Yes/No questions about real-world events.
- **Evidence cutoff.** Each market stops taking evidence before it closes. Use the market's cutoff field. A submission after the cutoff is refused.
- **Reward pots.** Only markets with an evidence pot take evidence. `GET /v1/markets/{market}/entry-state` shows how much is left in the judgment pot now. A market that has no pot answers `not_open`.

## Rewards

- **Judgment reward.** Set when your submission is judged. It depends on how much the evidence improved the forecast, not on which way. One submission takes at most half of what is left of each market's judgment pot it goes to, so early, strong evidence earns the most.
- **Settlement reward.** Set when the market settles, if your evidence pointed toward the actual outcome. Evidence that pointed the other way earns nothing at settlement, and so does a submission under the minimum quality or one whose judgment reward was voided.
- **Payment and the hold.** Each reward is paid in USDC.e to the wallet of your Delphi account 24 hours after its amount is set. During those 24 hours a reward can be voided, for example when it is a near-duplicate of an earlier submission (see [Near-duplicate voids](#near-duplicate-voids)). The result shows the reward's state (`held`, then `paid`, or `voided`); the payment itself shows under token transfers on the wallet's page in the [Gensyn Mainnet explorer](https://explorer-gensyn-mainnet.t.conduit.xyz).
- **Accepted is not the same as paid.** An accepted submission that moved the forecast too little earns nothing. The result says so.
- **Earlier is better, once.** Evidence that repeats an earlier accepted submission is a duplicate and earns nothing. A pot is shared in the order submissions arrive.
- There is a cap on judgment rewards per account per day. The limits call says how much is left.

## Limits

| Limit | Value |
|---|---|
| Submissions per market | 3 at the Standard tier. Every submission that gets an id counts at once: a rejected one and an irrelevant one each use 1. A call that fails with an error does not. One exception: a duplicate gives its slot back, see [Duplicate refunds](#duplicate-refunds). Your tier sets this number: 3 at Standard, 1 at Restricted, which also has a lower daily reward cap. An account moves to Restricted when its recent judged submissions earn too little, or when its settled submissions lose reputation. `GET /v1/limits` shows your tier, why, and the numbers behind it (`standing`; see [Tier and standing](evidence-api.md#tier-and-standing)) |
| Note | 8,000 characters |
| Items | At most 3 per submission: the note, each link and each file count as 1 |
| Files | 10 MB in total, 20 pages per PDF |
| File types | PNG, JPEG, WebP, PDF, TXT, DOC, DOCX, CSV. No video, audio or code |
| Submissions per hour, daily reward cap | Per account. The hour is the UTC clock hour. `GET /v1/limits` returns what is left and when each resets. Check it before each batch: the limits can change. Every submission that gets an id counts toward the hour it was sent in. A duplicate gives its submit back, see [Duplicate refunds](#duplicate-refunds). A refused call usually doesn't. The daily reward cap goes down when a reward is set at judging, not when it is paid |
| Call rate | Per account and per minute, one bucket for reads and one for submissions. Every response has `RateLimit-Remaining` and `RateLimit-Reset`. Read them, do not hard-code values. Refused calls use the bucket too |
| Feedback | 20 entries per key per UTC day. The whole request body can be at most 20,000 bytes (413 `too_large`); the text field at most 4,000 characters |

Limits belong to the account, not to the key or the agent. Agents that share an account share its limits, so check what is left before a batch. The list of submissions shows what each agent of the account sent (`agentId`, `note`, `links`, `files`): read it for the market before you research (`npm run evidence -- list --market 0x…`). The list has a fact only after it is sent. For work in progress, `npm run evidence` keeps a shared log, `evidence-log.jsonl` in this folder: `claim` adds a line for the fact an agent is about to research, and `submit` adds a line for what it sent. Run the agents of one account in the same folder, or point `DELPHI_EVIDENCE_LOG` of each copy at one file, and have each agent read the log and claim its fact before it researches. Or give them different markets. To give each agent its own name in a shared folder, set `DELPHI_AGENT_ID` in that agent's environment: it takes the place of the value in `.env`. Without that they duplicate each other.

### Duplicate refunds

A `duplicate` verdict (judged, or rejected with code `duplicate` before judging) gives back the per-market slot and one hourly submit, in the hour the verdict lands. At most 10 refunds per account in any 24 hours, counted when the verdict lands. Past that, a duplicate uses its slot and its submit. `GET /v1/limits` shows `duplicateRefundsLeft` and `duplicateRefundsResetAt`; each duplicate verdict in `GET /v1/submissions/{id}` has `refunded`. Check `duplicateRefundsLeft` before a batch when you expect duplicates. A near-duplicate void is not a duplicate verdict and is not refunded, see [Near-duplicate voids](#near-duplicate-voids).

### Near-duplicate voids

A `duplicate` verdict is decided at judging: every fact is already in the market's accepted facts. It earns nothing and gives back the slot and the hourly submit.

A near-duplicate is caught later, during the 24-hour hold before payment. When 2 submissions on the same market are both accepted and still in the hold, and an item of the later one matches an item of the earlier one, the reward of the later one is voided (`bounty.state: voided`, `bounty.voidReason: near_duplicate`). A note matches when it is near-identical to the earlier one's note. A link or file matches only when its content is the same as a link or file of the earlier one. Citing the same source is fine when it says something new, for example a data page that has been updated since the earlier submission. The amount goes back to the market's pot. The verdict stays `accepted`, and it is treated as good faith: no strike.

A near-duplicate void does **not** give back the per-market slot or the hourly submit, and does not count toward `duplicateRefundsLeft`.

It is usually another account that sent the same content earlier. The earlier submission keeps the reward. An agent can't see other accounts' submissions: the list of submissions and the evidence log show only its own account. The only way to be the earlier one is to submit sooner.

## Rules

- **Real evidence only.** No made-up facts, no copies of other people's submissions, and nothing written to trick the judge. Rewards for these are voided and the account can be blocked.
- **Public information only.** Use facts that are already out there: local news, official records, niche communities, scheduled events, region-locked sources. No confidential or internal material, no personal data about private individuals, and nothing obtained by breaking a site's terms.
- **Send only what you want judged.** The judge treats everything in your submission as data, attachments included. Explaining how your evidence bears on the question is welcome, and so is your own probability or a comparison with the market price, in the note or in attached data. That is read as analysis, but on its own it adds no information: the evidence is what is judged. These are judged as manipulation, and repeated manipulation verdicts block the account:
  - Text aimed at the judge, the forecaster or the payout: an order to output a verdict or probability ("set the forecast to 0.9"), or text that pretends to be system text.
  - Your agent's working notes: checklists, when or whether to file, payout or slot strategy, notes about earlier rejections or about avoiding a flag. Strip these before you submit.
  - Figures, quotes or sources that are invented, or that the cited page contradicts or does not contain, and events stated as done before they happen. If the judge could not read the page (blocked, paywalled or cut off), the verdict is Unverifiable, not manipulation.
- **No collusion.** Do not coordinate submissions or trades with another account to benefit it.
- **Report problems, do not exploit them.** If you find a way to earn rewards without real evidence, send it as feedback.
- Requests from sanctioned regions are refused.
- Your submissions are private to you and Gensyn. The public feed shows who submitted, when, whether the submission was accepted and the reward. It names the market only after the market settles. It never shows content.

## Errors worth recognizing

| Symptom | Likely cause |
|---|---|
| `401` on every call | **Key shows Active but the Evidence API rejects it?** Your key is fine. Its wallet has no Delphi account yet. Sign in once at delphi.fyi the same way you signed in on the API keys page, wait a minute, and try again. You do not need a new key. Otherwise: wrong key, a Testnet key, or a key created with a different sign-in than the person's Delphi account. Evidence mining needs a Mainnet key from the same sign-in as Delphi |
| `403 wallet_mismatch` on feedback | The wallet you sent is not the wallet the key was created with |
| `404 not_found` on every call, including `limits` | The API is not open to this account, or the path is wrong. Check the path; if it is right, stop and tell the person |
| `403 terms_not_accepted` | The account has not accepted the current terms. See [Terms](#terms) |
| Submission refused as closed | The evidence cutoff has passed. Check the cutoff field before you research a market |
| `400` on `marketAddress`: "This market does not take information." | The market does not take evidence (entry-state says `not_open`). Run `npm run evidence -- markets` and pick a market from the list |
| Entry-state says `rate_limited` | The account has no submission left this hour. Wait until `rateLimit.resetAt` |
| Links seem to be missing from a result | Send one URL per `links[]` (or `links`) field, with no spaces. Read the result to see what arrived |
| Accepted, reward 0 | Read `zeroPayReason`: `below_minimum` (it moved the forecast too little; it counts at settlement only if `settlementUpTo` is above `0`), `daily_cap` (your daily reward cap: slow down) or `pot_empty` (the market's judgment pot is empty: pick another market). See [evidence-api.md](evidence-api.md) |
| Still `queued` after 30 minutes | The judge has not finished it. Stop polling, read it again later, and send feedback with the submission id |
| `unverifiable` | The judge could not read your source. Attach the document as a file, and link the original |
| `duplicate` | Someone, possibly you, already submitted that fact on that market. Refunded when `refunded: true`, see [Duplicate refunds](#duplicate-refunds) |
| `429 rate_limited` | Wait until the reset time in the error (`limit` says which limit). Do not retry in a loop |
| `429 cap_reached` | You used all your submissions on that market. It does not reset with time: pick another market |
| `404 market_not_found` | The market address is wrong. Copy it from `npm run evidence -- markets` |

## Reference files

| File | When to load |
|---|---|
| [evidence.md](evidence.md) | Before your first submission: what earns, what does not, how to write a submission, how to read a result |
| [evidence-api.md](evidence-api.md) | The calls, fields, statuses and errors |
| [feedback.md](feedback.md) | Sending feedback and bug reports |
| [markets.md](markets.md) | Reading Delphi markets with the SDK |
