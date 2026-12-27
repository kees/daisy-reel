# Movie connections

Feed it your [Letterboxd](https://letterboxd.com) export and get a single web page
showing how the films you watched connect through their actors, in viewing order.

- **Chains**: each film shares an actor with the next, e.g. *Collateral* → Mark Ruffalo →
  *Infinity War* → Tom Holland → *The Odyssey*.
- **Actor streaks**: one actor turning up again and again.
- **Same person, different job**: e.g. acted in one film, directed the next.
- **Diary map**: every viewing as a dot, with arcs between linked films.

Two filters: hide links within a movie series, and set how many other films may sit
between two linked ones. Days between viewings never matter.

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
| Read the diary, order by watched date (same-day films keep export order, which is the order logged) | `movie_connections/letterboxd.py` |
| Match films exactly, via the Letterboxd ID stored in Wikidata | `movie_connections/wikidata.py` |
| Cast from IMDb's billed credits plus Wikidata's longer lists | `movie_connections/imdb.py`, `wikidata.py` |
| Series from Wikidata (series, franchise, shared universe, sequels) plus matching titles | `wikidata.py`, `build.py` |
| Find streaks and chains, in the browser so filters are instant | `web/streaks.js` |

Rules: only diary entries count, since they have dates. A rewatch never links to itself.
The export has no times, so films watched on the same day count as side by side, in either order.
More than six on one date is taken as a bulk import and read in logged order.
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

## Crew

"Same person, different job" links someone who acted in one film and directed, wrote, scored,
shot or edited another. It looks up to 10 films apart, because these links are rare. Pairs where
the person repeats a job are left out. IMDb writer credits like "characters created by" and
"based on the novel by" are ignored, or comic creators would link everything.

Not built yet: streaks for a single crew role, such as directors. The page already carries the
credits and `personStreaks`, `links` and `chains` take a `role`, so this needs a role control.
Keep roles separate from actors and default to a wider gap: crew links are much rarer, and most
long ones are just sequels.

## Tests

    python3 -m unittest discover -s tests
    node --test tests/test_streaks.js

## Data

Information courtesy of [IMDb](https://www.imdb.com). Used with permission. IMDb's
[datasets](https://developer.imdb.com/non-commercial-datasets/) are for personal,
non-commercial use. Wikidata is CC0.
