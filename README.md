# 🎼 Bio-data music portrait · Cell Music

**Turning microscope images into music: every cell becomes a note.**

[![Play it live](https://img.shields.io/badge/▶_Play_it_live-Cell_Music-ff8fc0?style=for-the-badge)](https://rominasr.github.io/bio-data-music-portrait/)
[![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/RominaSR/bio-data-music-portrait/blob/main/Code_Portrait_salivaire.ipynb)
[![Watch the video](https://img.shields.io/badge/Watch-Video-red?logo=youtube)](https://youtu.be/NkB7thNJmGY)

A drop of dried saliva, seen under the microscope, forms crystals. This project measures each crystal (its position, size, colour and brightness) and turns it into a note, writing a "musical portrait" of the person as a MIDI score.

## How it works

```mermaid
flowchart LR
    A[Microscope image] --> B[Contours<br/>OpenCV]
    B --> C[Measures per shape<br/>x, y, area, colour, luminosity]
    C --> D[Colour families<br/>nearest named colour]
    D --> E[Mapping to music]
    E --> F[MIDI score]
    E --> G[Cell Music<br/>live in the browser]
```

| Measured on each shape | Becomes |
|---|---|
| Height in the image | Pitch (higher shape, higher note) |
| Luminosity `0.2126 R + 0.7152 G + 0.0722 B` | Velocity (darker shape, louder note) |
| Area in pixels | Duration (from a 1/16 note to two bars) |
| Horizontal position | Start time |
| Colour family | Instrument and MIDI track |

## Two ways to explore it

**1. The notebook** (`Code_Portrait_salivaire.ipynb`) is the original analysis, step by step: contours, measurements, colour names, MIDI score and an audio preview. It runs in Colab with *Runtime → Run all*, with no Google Drive needed. It reproduces the original score (`musical_score_final_v5.mid`) note for note.

**2. Cell Music** ([rominasr.github.io/bio-data-music-portrait](https://rominasr.github.io/bio-data-music-portrait/), code in `web/`) is an interactive version that plays the saliva portrait and two other real microscope images (pollen grains and moss leaf cells):
- five ways to read an image: left to right (the original score), top to bottom, a ripple from the centre, a radar sweep, or a ripple from where you click;
- the original chromatic mapping, or a musical scale (pentatonic, modes, blues, hirajoshi…);
- each object plays a note when the cursor reaches it, longer for big objects and shorter for small ones; or move your own mouse over the image and each object sounds while you stay on it;
- height sets the pitch (5 octaves by default, 2 to 7), darkness the loudness, and colour the instrument (warm colours → violins, horn, cellos; yellow-green → oboe, clarinet, flute; blue-violet → harp, violas, glockenspiel; grey → piano, marimba), played with real recordings of a chamber orchestra;
- the outline colours the sound: spiky objects shimmer, long ones slide in, round ones start softly; position in the image sets the stereo position;
- hover an object to see its note, click it to hear it;
- live MIDI output (Web MIDI), and a download of the version you are hearing as a MIDI file.

It is a static site with no server side and no uploads. It uses only its own files, and a strict Content Security Policy (`web/_headers`) only allows those.

`tools/make_cells.py` builds `web/cells.json`. For the saliva portrait it uses the exact contours and colours of the notebook. The other images are separated from their background, and touching objects are split only where the "neck" between them is narrow (distance transform, h-maxima and watershed). Families come from the colours (k-means) or, for the black-and-white pollen, from the shapes; each colour family gets an instrument from its colour (warm → piano, strings, choir; yellow-green → plucked; blue-violet → bells and glass; grey → wood and music box).

## Repository

| Path | Content |
|---|---|
| `Code_Portrait_salivaire.ipynb` | The analysis notebook |
| `PARTICIPANT_8_*` | Traced contours and the measurements taken on them |
| `musical_score_final_v5.mid` | The original musical portrait |
| `web/` | Cell Music (HTML, CSS, JavaScript, data, images) |
| `tools/make_cells.py` | Image → `web/cells.json` |

## Image credits

| Image | Author / source | License |
|---|---|---|
| Saliva crystals | Participant 8, anonymised (this project) | — |
| [Pollen grains](https://commons.wikimedia.org/wiki/File:Misc_pollen.jpg) | Dartmouth College Electron Microscope Facility | Public domain |
| [Moss leaf cells](https://commons.wikimedia.org/wiki/File:Bryophyte_Leaf_Cells.jpg) | KarlGaff, Wikimedia Commons | CC BY-SA 4.0 |

**Instrument recordings:** [VS Chamber Orchestra: Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, CC0 (public domain). `tools/build_samples.py` picks one dynamic layer per instrument, checks each recording's real pitch, trims, normalises and encodes them to `web/samples/`.

## 🔒 Data and privacy
The data in this repository come from one anonymised participant, referred to as **Participant 8**. No name or other identifying information is included, and the original microscope photo is not published. The data are shared to make the notebook reproducible; please do not try to re-identify the participant.

## License
Code: [MIT](LICENSE). Saliva data: shared for research and educational use only. Other images: public domain or CC BY-SA 4.0, see above.
