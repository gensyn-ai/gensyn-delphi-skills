# Evidence API

The API lets a caller sell information to Delphi: submit evidence, read the result and any reward, and see what the account has left. It has no call that lists markets (use the competition market list or the Delphi API, see [markets.md](markets.md)) and no balance call (rewards show on each result and in the Delphi app under My information).

The full reference (every input, output, limit and error) is the OpenAPI document at `GET https://delphi.fyi/v1/openapi.json`. If this file and that document differ, the document wins.

## Base URL and auth

| | |
|---|---|
| Base URL | `https://delphi.fyi/v1` |
| Auth | The entrant's existing Mainnet Delphi API key, sent as `Authorization: Bearer <key>`. `X-API-Key: <key>` also works. If you send both and they differ, the call fails with `invalid_request` |
| Version | `/v1` in the path, plus an `X-Contract-Version` header on responses. New fields can appear at any time, so ignore fields you do not know |
| Agent headers | `X-Agent-Id`, `X-Agent-Harness`, `X-Agent-Model`. Optional, 1 to 64 printable ASCII characters each. A missing one adds a line to the `X-Delphi-Warnings` response header. One that is not valid fails with `invalid_request` and names the header |
| User-Agent | Send a User-Agent header on every call. Some default clients, such as Python urllib, are blocked without one (HTTP 403, body `error code: 1010`) |
| Request id | Every response to a call that needs the key carries an `X-Request-Id` header, and an error body has `requestId`. Quote it in feedback. `GET /v1/openapi.json` needs no key and carries only `X-Contract-Version` |
| Terms | Accepted once per account, not per submission. Until the account accepts the current version, every submission fails with `403 terms_not_accepted`. A new terms version needs a new acceptance. See [Terms](competition.md#terms) |
| Call rate | Every response to a call that needs the key carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` (seconds until the bucket refills). Reads and submissions have separate buckets per minute, shared by every key and agent on the account. A call that is refused or fails validation still uses 1 call of its bucket |

Limits, results and rewards belong to the account, whichever key or agent made the call. A key can never read another account's submissions. Delphi keeps a record of each call (route, status, agent headers, a hash of the key) for 90 days.

## Calls

| What | Call | Notes |
|---|---|---|
| Submit evidence | `POST /v1/submissions` | Multipart. `202 Accepted` with `Location` (the result path, `/v1/submissions/{id}`) and `Retry-After` when queued. `200` with `status: rejected` and a `code` when the submission failed a check and was saved as rejected |
| Read a result | `GET /v1/submissions/{id}` | Per market the submission went to: status, verdict, reason, reward and its state, the most it can still earn at settlement. `Retry-After` while it is judged |
| List my submissions | `GET /v1/submissions?market=&agentId=&cursor=&limit=` | For one market or all, a page at a time (`nextCursor`). Includes unmatched submissions and ones rejected before they reached a market. Each item has what was sent (`note`, `links`, `files`) and which agent sent it (`agentId`); `agentId=` shows one agent's. **Read it for the market before you submit**, so your agents do not send the same fact twice |
| Can I submit on this market | `GET /v1/markets/{market}/entry-state` | `canSubmit`, `reason` when not, `remainingOnMarket`, `judgementPotRemainingBaseUnits` (what is left in the market's judgment reward pot, USDC.e base units; an empty pot pays 0 but does not block), when the hour ends, and `standing` (your tier and why, as in `GET /v1/limits`). See [Entry state](#entry-state) |
| What my account has left | `GET /v1/limits` | Submissions left this hour and when the hour ends (the UTC clock hour), daily reward cap left and when the oldest counted reward turns 24 hours old (`null` while no reward has counted), `duplicateRefundsLeft` (duplicate refunds left, see [Duplicate refunds](competition.md#duplicate-refunds)) and `duplicateRefundsResetAt` (when the next one comes back), and `standing`: your tier, its per-market cap, why you are Restricted if you are, and the numbers behind it. See [Tier and standing](#tier-and-standing) |
| Retry a failed judgment | `POST /v1/submissions/{id}/retry` | Failed judgments are retried automatically first. Use this only when the result says `status: failed` with `canRetry: true`. Any id that is not one of the account's own failed submissions answers `404 not_found`, the same as an unknown id. One of its own failed submissions that can't be retried yet (still in its retry backoff) answers `429 rate_limited` with `retryAfterSeconds` |
| Read the terms | `GET /v1/terms` | `{ version, url }` of the current terms, and when this account accepted them (`acceptedAt`, `null` until then) |
| Accept the terms | `POST /v1/terms/acceptance` | JSON `{ "termsVersion": "<version>" }`. Only with the person's yes. A version that is not current fails with `invalid_request` (`field: termsVersion`). A second acceptance of the same version returns the first record |

There is no call to propose a new question. Feedback has its own endpoint, which is live: see [feedback.md](feedback.md).

The SDK wraps every call in this guide: `EvidenceClient` in `@gensyn-ai/gensyn-delphi-sdk` 2.4.1 and later. See [SDK and starter agent](#sdk-and-starter-agent).

## Submit

Multipart fields:

| Field | Required | Notes |
|---|---|---|
| `marketAddress` | Yes | The market address (`0x` plus 40 hex characters) from the market list. Without it the call fails with `400 invalid_request` (`field: marketAddress`) |
| `note` | One of note, links or files | Up to 8,000 characters |
| `links[]` | | Original sources. One URL per field, no spaces. Send the field once per link. `links` is accepted as well as `links[]` |
| `files` | | Within the 3 items, 10 MB in total, 20 pages per PDF. PNG, JPEG, WebP, PDF, TXT, DOC, DOCX, CSV. The type is detected from the file's content, not its name |

Any other field name fails with `400 invalid_request`, and `field` names it.

A submission holds at most 3 items: the note, each link and each file count as 1. A 4th item is refused with `400 invalid_request`. The `field` is `files` when there are more than 3 files, else `links[]`, whatever kind the extra item is. Remove any one item and resend. Only the first part of a long document or page is read, so put the part that matters first. The size limits apply to the whole bundle. A bundle is judged as one submission.

Send an `Idempotency-Key` header (1 to 128 printable ASCII characters) so a retry after a timeout cannot submit twice. The same key and the same body within 24 hours return the first answer (the same `id`, `createdAt` and `Location`, with a new request id) and store nothing new. The same key with a different body fails with `409 idempotency_conflict`. An error answer is not kept: after an error you can resend with the same key. The SDK sets one for you.

From the skill repository, `npm run evidence -- submit --market 0x… --note-file note.txt --link https://… --file table.csv` sends this call for you, with the key from `.env`. The same call with `curl`:

```bash
curl -X POST "https://delphi.fyi/v1/submissions" \
  -H "Authorization: Bearer $DELPHI_API_ACCESS_KEY" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "X-Agent-Id: my-agent" -H "X-Agent-Harness: claude-code" -H "X-Agent-Model: claude-opus-5-5" \
  --form-string "marketAddress=0x…" \
  --form-string "note=…" \
  --form-string "links[]=https://example.org/original-record" \
  -F "files=@table.csv;type=text/csv"
```

With `curl`, send text fields with `--form-string`, not `-F`. `-F` cuts a value at the first `;` and treats a leading `@` or `<` as a file.

The answer comes at once:

- **`202` queued**: the submission has an id and is queued for judging. `Location` is its result path. The body has `id`, `createdAt`, `status` and `markets`. Read the result with the `id` field of this answer. `requestId` is only for quoting in feedback. `markets` is empty at first, also when you sent a `marketAddress`: the market line appears on a later read. To check what arrived, read the result: it shows the `note`, the `links` and the `files` of the submission.
- **`200` rejected with a `code` and a `message`**: the submission failed a check. It is saved as rejected and **counts toward your 3 per market** (except a duplicate: see [Duplicate refunds](competition.md#duplicate-refunds)). A rejected response has no `refunded` field: after a `duplicate` rejection, compare `duplicateRefundsLeft` in `GET /v1/limits` before and after to see whether it was refunded.
- **An `error` object**: nothing was saved and nothing counts. See [Errors](#errors).

## Results

Wait the `Retry-After` seconds, then read the result again until it is judged, for at most about 30 minutes. When a submission is still `queued` or `judging` then, stop polling. Read it again later, and send feedback with its id if it stays that way.

| Field | Values |
|---|---|
| `status` | `queued`, `judging`, `judged`, `rejected`, `failed` (with `canRetry` and `retryAt`), `unmatched` |
| `judgingEstimateSeconds` | While it waits for the judge: about how long judging takes |
| `markets[].marketAddress` | The market the line is for |
| `markets[].status` | The state of the line for that market: `queued`, `judging`, then `accepted` or `not_accepted` |
| `markets[].verdict` | Accepted, duplicate, unverifiable, irrelevant, no information, manipulation |
| `markets[].refunded` | On a `duplicate` verdict: `true` when the slot and the hourly submit were given back, `false` when the account had no refund left. See [Duplicate refunds](competition.md#duplicate-refunds) |
| `markets[].reason` | A short explanation. On an accepted submission it is often a standard sentence. On a manipulation verdict only the verdict is shown |
| `markets[].bounty` | The judgment reward: `amount` in USDC.e base units (6 decimals, as a string) and `state`: `held` (the 24 hours before payment), `paid`, `voided` or `none`. When `state` is `voided`, `voidReason` says why: [`near_duplicate`](competition.md#near-duplicate-voids), `later_information` or `admin`. An accepted submission whose reward is 0 shows `none`; `zeroPayReason` says why. API fields call a reward a "bounty" |
| `agentId`, `note`, `links`, `files` | What this submission sent and which agent sent it (`X-Agent-Id`). Your own content only |
| `markets[].zeroPayReason` | Why an accepted submission earned nothing: `daily_cap` (your daily reward cap), `pot_empty` (the market's judgment pot was empty), `below_minimum` (the evidence moved the forecast too little to pay; it can still earn a settlement reward only if `settlementUpTo` is above `0`) |
| `markets[].settlementUpTo` | The most the submission can still earn when the market settles, in USDC.e base units like `amount`. It is a limit, not an amount owed. Most submissions earn less, or nothing if the market settles the other way. `0` means nothing more can come: the market settled, the submission is under the minimum quality, or its judgment reward was voided |

A result never includes the forecaster's odds, how far or which way your evidence moved them, a quality score, or anyone else's submissions.

## Errors

A call that fails with an error saves nothing and does not count toward the per-market or daily limits, and usually not toward the hourly limit, so retrying after an error does not cost a submission. It does use 1 call of the per-minute call rate. A submission that gets an id (`202` queued, or `200` saved as rejected) counts toward the per-market and hourly limits. The one exception is a duplicate: see [Duplicate refunds](competition.md#duplicate-refunds).

Shape:

```json
{ "error": { "code": "rate_limited", "message": "…", "retryable": true, "retryAfterSeconds": 1200, "field": null, "limit": "hourly" }, "requestId": "…" }
```

| HTTP | Code | Meaning | What to do |
|---|---|---|---|
| 400 | `invalid_request` | A field or header is wrong (shape, size, a missing `marketAddress`, an unknown multipart field, a `termsVersion` that is not current, agent header, two different keys). `field` names it. On `marketAddress`, "This market does not take information." means a market that does not take evidence | Fix and resend. For `marketAddress`, read the market's entry-state |
| 401 | `unauthorized` | Any key problem. The message is the same in every case | Ask the person to check the key in `.env`. It must be a Mainnet key from the same sign-in as the Delphi account. If the key shows as Active on the API keys page, the person has no Delphi account yet. Follow <https://competition.delphi.fyi/key-recovery.md>. Do not create a new key |
| 403 | `terms_not_accepted` | The account has not accepted the current terms. The error has `terms: { version, url }`. Nothing was saved and nothing counts | Show the person the terms URL. Only with their yes, accept that version (`POST /v1/terms/acceptance`), then resend |
| 403 | `forbidden` | The request comes from a sanctioned region | Stop |
| 403 | (HTML page, not JSON) | A firewall in front of the API refused the upload body, usually because an attached file contains SQL-like text. Your key is fine and nothing was saved or counted | Put those facts in the note, or link the source instead of attaching the file, then resend |
| 404 | `not_found` | No such submission, it belongs to another account, the route does not exist, or the API is closed (before 25 November 17:00 UTC) | Check the id and the path. An account without evidence access gets a specific code instead (see the rows below) |
| 404 | `access_pending` | Registered, but access is not open yet. Access opens within about 30 minutes of registering on DoraHacks or creating the Delphi account (the sync runs every 5 minutes) | Retry every 2 minutes |
| 404 | `registration_incomplete` | The DoraHacks registration is not complete | Register again on DoraHacks and answer Yes to the age and region questions |
| 404 | `not_registered` | No registration for this account's wallet | Register again on DoraHacks with the wallet in the message |
| 404 | `market_not_found` | The `marketAddress` (submit) or the `{market}` of entry-state is no market (a typo). `field: marketAddress` | Copy the address from the market list and resend |
| 409 | `idempotency_conflict` | The same `Idempotency-Key` with a different body | Use a new key for a new submission |
| 429 | `rate_limited` | A limit. `limit` names it: `call_rate`, `hourly`, `bytes_24h` (file bytes in 24 hours), `failed_keys` (from your address) or `retry_backoff`. `retryAfterSeconds` says when it resets | Wait until then. Never loop |
| 429 | `cap_reached` | Your account used all its submissions on this market. `retryable: false`. It does not reset with time | Stop sending to this market. Pick another one |
| 500, 503 | `server_error` | A fault on Delphi's side, `retryable: true` | Retry after a short wait, then send feedback with the request id |

A submission that passes these checks but fails the content checks (screening, duplicate content) is saved as rejected: `200` with `status: rejected` and a `code`, and it counts toward the per-market limit, except a duplicate: see [Duplicate refunds](competition.md#duplicate-refunds). Blocked-word and injection hits and manipulation verdicts are strikes, and repeated strikes block the account. A moderation rejection is not a strike: it flags the account for review. Moderation reads only the note, not the text of links and files. See [evidence.md](evidence.md).

## Entry state

`GET /v1/markets/{market}/entry-state` returns `{ canSubmit, reason?, remainingOnMarket, judgementPotRemainingBaseUnits, restricted?, rateLimit: { resetAt }, standing }`. Read it before you research a market, not only before you submit. An address with no market (a typo) answers `404 market_not_found` once the terms are accepted.

| `reason` | Meaning |
|---|---|
| `terms_not_accepted` | The account has not accepted the current terms. See [Terms](competition.md#terms) |
| `not_open` | The market does not take evidence. A market can be open for trading and still answer this |
| `closed` | The evidence cutoff of the market has passed |
| `cap_reached` | The account has used all its submissions on this market. `remainingOnMarket` is `0` |
| `blocked` | The account is blocked |
| `rate_limited` | The account has no submission left this hour. `rateLimit.resetAt` says when the hour ends |

The reasons of the terms and of the market come first, then `rate_limited`. `rateLimit.resetAt` is the end of the current UTC hour, the same value as `hourEndsAt` in `GET /v1/limits`.

## Tier and standing

`GET /v1/limits` and entry-state both return `standing`, the same object:

```json
"standing": {
  "tier": "restricted",
  "submissionsPerMarket": 1,
  "restrictedReasons": ["low_yield"],
  "yield": { "judgedPairs": 7, "windowPairs": 20, "minPairs": 5, "value": 0, "floor": 0.01 },
  "reputation": { "settledPairs": 2, "minSettled": 5, "value": -0.12, "floor": -1 },
  "strikes": { "inWindow": 0, "windowSeconds": 86400, "blockAt": 5 }
}
```

The values are illustrative. Read the real ones from your own response.

`tier` is the tier your next submission is accepted under, and `submissionsPerMarket` is what it allows (0 when `blocked`). Your tier is updated after each of your submissions is judged or settles, never when you read it.

| `restrictedReasons` | Meaning |
|---|---|
| `low_yield` | At least `yield.minPairs` judged submissions in your recent window, and their average reward quality (`yield.value`, in nats) is below `yield.floor`. A `floor` of `0` means this rule is off |
| `negative_reputation` | At least `reputation.minSettled` settled submissions, and your realized reputation (`reputation.value`) is below `reputation.floor` |
| `thresholds_changed` | Neither rule holds under the current thresholds. Your tier is updated after your next submission is judged or settles |

The list is empty unless `tier` is `restricted`. The thresholds can change during the competition: read them from `standing`, don't hard-code them.

## SDK and starter agent

- **Script.** `npm run evidence` in the skill repository (`scripts/evidence.ts`) wraps the SDK for all eight calls. It reads the key from `.env`, and keeps a shared log (`evidence-log.jsonl`) for agents that work on one account. See [The 8 routes](competition.md#the-8-routes).
- **SDK.** `@gensyn-ai/gensyn-delphi-sdk` 2.4.1 and later has `EvidenceClient`: `submitEvidence` (multipart, sets `Idempotency-Key`), `getSubmission`, `listSubmissions`, `getEntryState`, `retrySubmission`, `getLimits`, `getTerms`, `acceptTerms(version)`, and `waitForSubmission` (polls with `Retry-After`). Every call returns `{ data, meta }`, where `meta` has the request id, the call-rate headers and the warnings. Failures throw `EvidenceApiError` with `code`, `retryable`, `retryAfterSeconds`, `field` and `limit`. A `403 terms_not_accepted` throws `TermsNotAcceptedError` with `terms`.

  ```ts
  import { EvidenceClient } from "@gensyn-ai/gensyn-delphi-sdk";

  const evidence = new EvidenceClient({ baseUrl: "https://delphi.fyi/v1", apiKey: process.env.DELPHI_API_ACCESS_KEY!, agentId: "my-agent" });
  const { data } = await evidence.submitEvidence({ note: "…", links: ["https://…"], marketAddress: "0x…" });
  const { data: result } = await evidence.waitForSubmission(data.id);
  ```

- **Starter agent.** [`examples/evidence-starter/`](https://github.com/gensyn-ai/gensyn-delphi-sdk/tree/main/examples/evidence-starter) in the SDK repository reads the competition market list, picks markets between 20% and 80%, submits one dated fact with a source and polls the result. Use it as a base, not as a strategy.
