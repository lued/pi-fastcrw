# Compatibility

What this release was actually run against, and where the version pins live.

## Supported versions

| Component | Supported |
| --- | --- |
| pi | **1.3.0 and 1.4.0** (loaded and executed through the real pi extension runtime in both). Older 1.x has no such record. |
| Node.js | **22.19+**. CI runs 22 and 24; the release was also exercised on 26. |
| fastCRW engine | REST API **v0.37.x** (the version this release was written against). Newer engines are expected to work; `fastcrw_search` and `fastcrw_scrape` were exercised against engine **0.39.0** on 2026-10-22, the remaining tools were not. |
| Hosted control plane | `https://fastcrw.com/api`. `fastcrw_monitor` is **not verified against the live hosted API** — see [Hosted monitors](monitoring.md). |

The four `peerDependencies` (`@earendil-works/pi-*`, `typebox`) are host packages that pi itself supplies to extensions. Pi's package authoring contract (`docs/packages.md`) requires them to be declared with a `"*"` range and never bundled, which is what this package does; the exact versions actually exercised are pinned in `devDependencies`.

## Tool schema portability

Pi sends a tool's `parameters` to the provider unchanged unless the tool opts into JSON-schema constrained sampling, so this package keeps every schema inside the subset strict tool compilers implement and enforces the dropped constraints in `execute()`:

- No `anyOf`, `oneOf` or `const`. Google's function schemas reject them, which is what `StringEnum` exists to avoid.
- No `uniqueItems`, `contains`, `not`/`if`/`then`, `propertyNames` or the other keywords strict compilers do not implement. Duplicate `sources`, change-tracking `modes` and monitor webhook `events` are deduped in the request body instead.
- No TypeBox internals such as `~optional`. `StringEnum` is plain JSON Schema, so optional string enums are wrapped in `Type.Unsafe` before `Type.Optional`.

`scripts/portable-schema.mjs` audits every registered tool in the offline and live smoke suites. This is not cosmetic: **gpt-6.2** on the ChatGPT/Codex backend behind an OpenAI-compatible proxy rejects a request whose tool schema contains `uniqueItems` with HTTP 400 `invalid_json_schema` — `Unimplemented keys: ["uniqueItems"]. Compilation limits apply to all strict schemas in the request.` The same catalog without that keyword is accepted, and **gpt-6.1** accepted it with the keyword, so the endpoint changed its schema contract rather than this package changing its schemas.
