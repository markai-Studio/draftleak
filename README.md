# draftleak

**Stops draft leftovers from being published.** One file, no dependencies, nothing leaves your computer.

[Español](README.es.md)

![draftleak finds six leftovers in a caption](demo.gif)

You ask a chatbot for a caption, paste it, publish it. And there it is, live: *"Sure! Here's a shorter version of your caption:"*. Or `[Your Name]`. Or the note to your designer, *"Photo: none"*.

We wrote this after three of those notes got into our own social media texts in six days, one of them already scheduled.

## Try it

**On your phone or without installing anything:** paste your text at [markai-studio.github.io/draftleak](https://markai-studio.github.io/draftleak/). It runs in your browser and nothing is sent.

You need [Node.js](https://nodejs.org) 18 or later.

```bash
npx github:markai-Studio/draftleak caption.txt
```

Or check whatever you just copied, before you paste it:

```bash
pbpaste | npx github:markai-Studio/draftleak       # macOS
xclip -o -sel clip | npx github:markai-Studio/draftleak   # Linux
```

No npm? Download [`draftleak.mjs`](draftleak.mjs) and run `node draftleak.mjs caption.txt`. That file is the whole tool.

## What it catches

| | Example |
|---|---|
| Chatbot replies | `Here's a shorter version of your caption:` · `Would you like me to adjust the tone?` |
| AI residue | `:contentReference[oaicite:0]` · `【4†source】` · `utm_source=chatgpt.com` |
| Empty placeholders | `[Your Name]` · `{first_name}` · `{{city}}` · `*\|FNAME\|*` · `Lorem ipsum` · `$XX` |
| To-dos | `TODO: check the price` · `FIXME` · `TKTK` |
| Internal notes | `Photo: none` · `Caption (US):` · `Hook:` · `Internal note:` |
| Raw markup | `**bold**`, `## Title` or `<br>` where they will show up as symbols |

It works in **English, Spanish and Italian**, and it knows that "TODO INCLUIDO" is Spanish for "all inclusive", not a to-do.

It leaves `Photo: Jane Doe / Unsplash`, `[1]`, `[sic]`, `#hashtags` and `Here's the recipe:` alone. `TBD` and `I hope this helps` are shown as warnings and do not block.

## Put it before the publish button

The exit code is `1` when something leaked, so it can stop a script, a CI job or an AI agent:

```bash
node draftleak.mjs caption.txt && ./publish.sh caption.txt
```

For an agent, one line in its instructions is enough: *"Before publishing any text, run it through `node draftleak.mjs`. If it exits with 1, fix the text and run it again."*

From JavaScript:

```js
import { check } from './draftleak.mjs';
check('Hi [Your Name]'); // [{ line: 1, column: 4, kind: 'empty placeholder', … }]
```

`.md` and `.mdx` files are read as Markdown: formatting, code and front matter are ignored. Options: `--markdown`, `--allow <regex>` to ignore matching lines, `--json`.

## What it does not do

- It does not judge style or guess whether AI wrote the text. For that there are tools like [Vale](https://github.com/vale-cli/vale) or [slopless](https://github.com/berelevant-ai/slopless).
- It does not fix anything. It shows you the line.
- It uses fixed patterns, not AI. It will miss phrases it does not know, so still read your text. If one gets past it, open an issue with the line.

## Tests

```bash
node --test
```

MIT © Markai Studio
