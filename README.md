# gist-render

Static, dependency-free viewer that renders **interactive quizzes** and **flashcards**
from a JSON file stored in a GitHub Gist.

- Hosted on GitHub Pages: **<https://product-teammate.github.io/gist-render/viewer/>**
- Vanilla JS, no framework, no external CDN requests, no analytics
- MIT licensed — fork freely

## URL contract

```
https://product-teammate.github.io/gist-render/viewer/?type=<TYPE>&gist=<RAW_GIST_URL>
```

| Param   | Required | Value                                                                 |
|---------|----------|-----------------------------------------------------------------------|
| `type`  | yes      | `quiz` or `flashcard`                                                 |
| `gist`  | yes      | URL-encoded **raw** gist URL pointing at a single `.json` file        |
| `title` | no       | URL-encoded title override (otherwise uses `title` from the JSON)     |

If `gist` is a relative path it is resolved against the viewer URL —
this lets you preview the bundled examples under `docs/examples/`.

### Examples (bundled)

- Quiz: [`viewer/?type=quiz&gist=examples/quiz-sample.json`](docs/viewer/?type=quiz&gist=examples/quiz-sample.json)
- Flashcard: [`viewer/?type=flashcard&gist=examples/flashcard-sample.json`](docs/viewer/?type=flashcard&gist=examples/flashcard-sample.json)

## JSON schemas

### Quiz

```json
{
  "title": "Today's phrasal verbs",
  "created_at": "2026-04-15",
  "author": "english-coach",
  "shuffle": true,
  "items": [
    {
      "type": "mcq",
      "q": "'Give up' is closest to?",
      "options": ["stop trying", "give a gift", "ascend", "wake up"],
      "correct": 0,
      "explanation": "'Give up' = stop trying, surrender."
    },
    {
      "type": "fill-blank",
      "q": "Complete: 'Please ___ the lights before leaving.'",
      "answer": "turn off",
      "accept": ["turn off", "switch off"],
      "explanation": "'Turn off' = deactivate a device."
    }
  ]
}
```

Item types:

- `mcq` — `options[]`, `correct` index, optional `explanation`
- `fill-blank` — `answer` plus optional `accept[]` alternates
  (case-insensitive, whitespace-collapsed comparison)

### Flashcard

```json
{
  "title": "B2 phrasal verbs week 1",
  "created_at": "2026-04-15",
  "cards": [
    {
      "front": "give up",
      "back": "stop trying, surrender",
      "example": "Don't give up on your dreams.",
      "tags": ["phrasal-verb", "b2"]
    }
  ]
}
```

## Viewer behavior

### Common

- Fetches the gist raw URL on load, parses JSON, shows title + author + count
- Sticky progress bar, mobile-first layout, automatic dark mode via
  `prefers-color-scheme`
- Keyboard-reachable, ARIA-labeled, semantic HTML
- No external CDN requests other than the gist fetch

### Quiz mode

- One question per card; MCQ or fill-blank
- MCQ: click or press `1`–`4`; fill-blank: type answer and press `Enter`
- After answering you see correct/wrong + explanation, then `Space` or
  the **Next** button to advance
- Progress is persisted in `sessionStorage` keyed by a hash of the gist URL
  so refreshing doesn't lose state
- Final card shows score and a list of questions you missed
- `shuffle: true` randomizes question order (persisted per session)

### Flashcard mode

- Click / tap / `Space` to flip
- After flip, pick **Hard** (`1`), **Good** (`2`), or **Easy** (`3`)
- Leitner boxes stored in `localStorage` — intervals:
  box 1 → 1 day, box 2 → 3 days, box 3 → 7 days, box 4 → 30 days
- Next session only shows cards whose `nextReview` time has passed
- **Show again (reset)** clears the deck's SRS state

## Fork / self-host

```bash
# Fork via GitHub UI, or:
gh repo fork product-teammate/gist-render --clone=true
cd gist-render

# Enable Pages pointing at main / docs, e.g. via the UI or:
gh api -X POST /repos/<you>/gist-render/pages \
  -f 'source[branch]=main' -f 'source[path]=/docs'
```

Your viewer will be live at `https://<you>.github.io/gist-render/viewer/`.
Nothing else to configure — drop new JSON into any gist and link to it.

## Design constraints

- Vanilla JS ES modules, no framework
- Total JS payload well under 50 KB uncompressed
- System UI font stack only
- No service workers, no analytics, no tracking, no external requests beyond the gist fetch

## License

MIT — see [LICENSE](LICENSE).
