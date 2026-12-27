# Movie connections

Feed it your [Letterboxd](https://letterboxd.com) export and get a single web page
showing how the films you watched connect through their actors, in viewing order.

- **Chains**: each film shares an actor with the next, e.g. *Collateral* → Mark Ruffalo →
  *Infinity War* → Tom Holland → *The Odyssey*.
- **Actor streaks**: one actor turning up again and again.
- **Diary map**: every viewing as a dot, with arcs between linked films.

Two filters apply to everything: hide links within a movie series, and set how many
other films may sit between two linked ones. Days between viewings never matter.

## Use it

Needs Python 3.9 or later. No packages, accounts or API keys.

1. In Letterboxd: Settings → Data → Export your data.
2. Run `python3 build.py letterboxd-yourname-....zip`
3. Open `site/index.html`. It is one self-contained file.

The first run downloads about 1.1 GB from IMDb into `cache/`. Later runs reuse it.
`--no-imdb` skips that, with thinner casts. `--refresh` fetches everything again.
Your export, the cache and the page are git-ignored, so your diary is not committed.

## How it works

| Step | Where |
|---|---|
| Read the diary, order by watched date (same-day films keep export order) | `movie_connections/letterboxd.py` |
| Match films exactly, via the Letterboxd ID stored in Wikidata | `movie_connections/wikidata.py` |
| Cast from IMDb's billed credits plus Wikidata's longer lists | `movie_connections/imdb.py`, `wikidata.py` |
| Series from Wikidata (series, franchise, shared universe, sequels) plus matching titles | `wikidata.py`, `build.py` |
| Find streaks and chains, in the browser so filters are instant | `web/streaks.js` |

Rules: only diary entries count, since they have dates. A rewatch never links to itself.
With series hidden, a series counts as one film in a streak, but can still link to films
outside it. Two films share a series only if they carry the same tag, so *The Batman* and
*Spider-Man* never merge just because some crossover exists.

### Fixing mistakes

Edit `overrides.json`, keyed by the film's Letterboxd slug (the end of its URL), then rebuild:

```json
{
  "some-film": {"imdb": "tt1234567", "series": ["My Series"], "remove": ["Person Not Really In It"]}
}
```

`build.py` lists films with no cast. Wikidata doesn't distinguish archive footage or clips
from real roles, so an odd link is worth checking.

## Adding crew

The groundwork is there: directors, writers, composers, cinematographers and editors are
already fetched into `cache/data.json`, and every function in `web/streaks.js` takes a `role`.
What remains is passing more roles to `trim()` in `build.py` and a role control in the page.

Suggestions from trying it on a 756-viewing diary:

- **Keep roles separate, don't pool them.** Crew links are rarer than actor links and would
  vanish among them. Use a control: Actors / Directors / Writers / Composers / ...
- **Allow a wider gap.** Crew repeat less often, so the default should be nearer 3 than 1.
- **Hiding series matters more.** Franchises keep their crew, so most long crew streaks are
  just sequels.
- **The best extra is crossing roles**: someone who acts in one film and directs the next.
  People share one id across roles, so this needs only a combined role list.
- **Watch writers.** "Based on characters by" credits count as writing, so comic and
  franchise creators produce links that aren't really there.

## Tests

    python3 -m unittest discover -s tests
    node --test tests/test_streaks.js

## Data

Information courtesy of [IMDb](https://www.imdb.com). Used with permission. IMDb's
[datasets](https://developer.imdb.com/non-commercial-datasets/) are for personal,
non-commercial use. Wikidata is CC0.
