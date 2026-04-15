# Manual QA URLs

## Bundled examples (no network needed)

- Quiz: <https://product-teammate.github.io/gist-render/viewer/?type=quiz&gist=examples/quiz-sample.json>
- Flashcard: <https://product-teammate.github.io/gist-render/viewer/?type=flashcard&gist=examples/flashcard-sample.json>

## Error states

- Missing params: <https://product-teammate.github.io/gist-render/viewer/>
- Unknown type: <https://product-teammate.github.io/gist-render/viewer/?type=wat&gist=examples/quiz-sample.json>
- Bad URL: <https://product-teammate.github.io/gist-render/viewer/?type=quiz&gist=https%3A%2F%2Fexample.invalid%2Fnope.json>
- Bad JSON: point `gist` at any non-JSON URL

## Gist-based smoke test

Create a secret gist containing a valid quiz JSON, grab the raw URL, then:

```
https://product-teammate.github.io/gist-render/viewer/?type=quiz&gist=<url-encoded raw URL>
```

## Keyboard smoke test

- MCQ: press `1`, `2`, `3`, `4` to select; `Space` to advance
- Fill-blank: type, `Enter` to check, `Space` to advance
- Flashcard: `Space`/`Enter` to flip; `1`/`2`/`3` for Hard/Good/Easy
