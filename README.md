# Close Knit

[Make a card](https://sen2450yang.github.io/close-knit/) · [Try December 30 with five friends](https://sen2450yang.github.io/close-knit/#d=5&p=2&set=5) · [Watch the 18-second demo](https://sen2450yang.github.io/close-knit/demo.mp4) · [中文版](https://sen2450yang.github.io/close-knit/#d=1&p=1&lang=zh)

![Two winter cards with knitted sweaters, each paired with a different asteroid](docs/cover.jpg)

Give five people five different asteroids. A small gift agent reads the sort of thing each person likes, looks up real Earth approaches, and finds a set that fits the same winter date as closely as possible.

For the week of December 25–31, 2026. Built by LedgerLensLab for [Fly.io Hack-mas](https://fly.io/hackmas/) with AI assistance.

**Try the awkward date.** The December 30 feed contains just two visitors. A five-person set borrows two from December 29 and one from December 31. Use the arrows to name each card, inspect the matches and download the A4 cut sheet. Names are added locally. Sharing a link omits them.

## What actually ran

On December 26 at 12:12 UTC, the [agent at this commit](https://github.com/sen2450yang/close-knit/tree/142726b2c82c639c351c7ed244734e4808f4a437) ran on a Fly Sprite with a named Custom API connector. It fetched 32 encounters from NeoWs and built [the catalog](docs/catalog.json). [Run record](run.json) includes the output digest and checks by day. It is a project log.

The static demo replays the agent’s 70 single matches and seven five-person sets so a visit needs no account or live service. Each sweater is drawn from individual stitch tiles. Trail count follows speed, stars follow Earth distance and the central motif uses the logarithm of the upper diameter estimate. These are visual encodings, not scale drawings.

## How the match works

One asteroid can be three people's first choice. For example, on December 26 the fastest visitor in our development snapshot also had the smallest lower diameter estimate and the greatest Earth distance. A greedy gift list gives the last person whatever is left.

1. A [MiniLM encoder](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) compares a brief with five written preferences. It returns the closest and second closest by cosine similarity. The gap measures separation between two text matches. It has no probability interpretation.
2. A Fly Sprite discovers the `close-knit-sky` connector with `sprite-env` and asks its gateway for a week of Earth approaches from [NASA NeoWs](https://api.nasa.gov/). The request contains dates only. The connector supplies the API credential.
3. The agent checks date, body, ID and physical quantities. A single gift selects the fastest, nearest, farthest, smallest lower diameter bound or largest upper diameter bound for the day. Diameter intervals can overlap.
4. A group expands symmetrically one day at a time until everyone can have a distinct object. It assigns each object at most once, first minimizing total day offsets and then the sum of squared zero-based preference ranks. Ties use the sorted ID tuple in recipient order. A card always uses the object's actual approach date.

The match is a keepsake. Dates and modelled distances are a snapshot of the feed and can change with new observations. It confers no naming or ownership rights. NASA and JPL do not sponsor this project.

## Reproduce on a Sprite

Use a new **Sprites 2** environment with Python 3.11–3.14, CPU and about 2 GiB RAM. Follow [Fly's connector guide](https://docs.fly.io/sprites/api/connectors/create-a-custom-api-connector) to create a Custom API connection named `close-knit-sky`. Set its base to `https://api.nasa.gov`, use query authentication with parameter `api_key` and put a valid NASA credential in Fly's connector settings. Restrict access to the intended Sprite. No cloud credential belongs in this repository.

From inside the Sprite, in this checkout, run the single-use builder. It installs the three pinned top-level packages into a temporary folder, checks the pinned model files, prints a sample five-person plan and a SHA-256 for the UTF-8 catalog. The one-line JSON between `CATALOG_START` and `CATALOG_END` includes a final LF when saved.

```sh
python3 -B on_sprite.py
```

For a custom pairing in your own Python environment, install `requirements.txt`. Repeat `--brief` for up to eight people, use `--avoid ID` to exclude a previous gift, and keep people's names and private details out of the briefs.

```sh
python3 -m pip install -r requirements.txt
python3 close_knit.py --connector close-knit-sky --date 2026-12-30 \
  --brief "A sprinter who always races the bus" \
  --brief "A tiny treasure for a collector"
```

For a local development run, replace `--connector close-knit-sky` with `--fixture path/to/feed.json`. The file must contain a NeoWs `near_earth_objects` map with all seven dates. Local output is labelled as a fixture. The first inference downloads the pinned tokenizer and quantized ONNX model from Hugging Face. Weights are not redistributed.

## Tests

```sh
python3 -B -m unittest -v
```

The tests use invented objects and the standard library. They check malformed inputs, missing days, duplicate IDs, exclusions, connector isolation and optimal group allocation against an exhaustive search.

Check the actual run from the repository root. The Python verifier enumerates 114,360 possible five-person assignments across the seven smallest viable date windows. The Node check also exercises both languages, alternate matches, malformed links and name exclusion.

```sh
python3 -B verify_snapshot.py
node test_web.cjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the local demo](http://127.0.0.1:8000/) in a browser.

## Credits

- Earth approach data from NASA Near Earth Object Web Service (NeoWs), based on the JPL small-body database.
- [all-MiniLM-L6-v2, pinned revision](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41), Apache 2.0, run with ONNX Runtime on CPU.
- Original concept, implementation and documentation by LedgerLensLab with OpenAI Codex. The matching rules and gift lines are creative choices by the project.
- Latin type uses Fraunces and DM Sans. Outline icons are from Tabler. See the [third-party licenses](THIRD_PARTY.md). The video uses sample names and has no audio.
