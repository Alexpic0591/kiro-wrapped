# Kiro Wrapped

Your year with Kiro, told as a "Wrapped" style story: hours, prompts, active days, favourite model, projects, skills, tools, languages, your "personality" and a final card you can save.

![Kiro Wrapped slides and share card, with sample data](docs/preview.png)

*Screenshots use sample data.*

Everything runs on your computer: it reads your local Kiro history and writes a single HTML file. No API key, no dependencies, no upload.

> Unofficial fan project, not affiliated with AWS, Anthropic or Spotify.

## Requirements

- Node.js 18 or newer
- Kiro history on this computer (`~/.kiro`)

## Usage

```bash
git clone https://github.com/Alexpic0591/kiro-wrapped
```

```bash
node kiro-wrapped/scripts/wrapped.mjs --kiro --name Alex
```

The page is saved to `~/kiro-wrapped/` and opened in your browser.

| Option | Effect |
|---|---|
| `--kiro` | required: reads Kiro history |
| `--name <name>` | name shown (default: your git user name) |
| `--year <year>` | a year other than the current one |
| `--out <folder>` | where to save |
| `--no-open` | don't open the browser |

## What it counts, and the limits

- Kiro history has no token counts, so there is no dollar value or ranking.
- Skills are an estimate: those Kiro loaded, or `SKILL.md` files read from `.kiro/` and `.agents/`.
- The oldest history (`.chat` files, read on macOS only) gives prompts, hours and model, but no projects or tools.
- Messages sent by external orchestrators may be counted as yours.

## Privacy

- The page shows your first prompt of the year and your project names: **don't share the whole page**. The final share card leaves them out.
- The page loads fonts from Google Fonts, so opening it makes your browser contact Google. Your data is not sent.

## License

Inspired by [claude-wrapped](https://github.com/nateherkai/claude-wrapped) by Nate Herk, from which part of the code is derived. MIT, see [LICENSE](LICENSE).
