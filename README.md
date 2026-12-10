# 🎼 Bio-data music portrait · Cell Music

**Turning microscope images into music: every cell becomes a note.**

[![Play it live](https://img.shields.io/badge/▶_Play_it_live-Cell_Music-ff8fc0?style=for-the-badge)](https://cell-music.pages.dev)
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

**2. Cell Music** ([cell-music.pages.dev](https://cell-music.pages.dev), code in `web/`) is an interactive version that plays the saliva portrait and four other microscope images:
- five ways to read an image: left to right (the original score), top to bottom, a ripple from the centre, a radar sweep, or a ripple from where you click;
- the original chromatic mapping, or a musical scale (pentatonic, modes, blues, hirajoshi…);
- hover a cell to see its note, click it to hear it;
- an instrument per colour family, which you can change or mute;
- live MIDI output (Web MIDI), and a download of the version you are hearing as a MIDI file.

It is a static site with no server side and no uploads. It uses only its own files, and a strict Content Security Policy (`web/_headers`) only allows those.

`tools/make_cells.py` builds `web/cells.json`. For the saliva portrait it uses the exact contours and colours of the notebook. For the other images, it segments them automatically (Felzenszwalb graph-based segmentation) and groups the colours into families with k-means.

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
| [Antarctic diatoms](https://commons.wikimedia.org/wiki/File:Diatoms_through_the_microscope.jpg) | Prof. Gordon T. Taylor, Stony Brook University · NOAA Corps Collection | Public domain |
| [Pollen grains](https://commons.wikimedia.org/wiki/File:Misc_pollen.jpg) | Dartmouth College Electron Microscope Facility | Public domain |
| [Endothelial cells](https://commons.wikimedia.org/wiki/File:FluorescentCells.jpg) | ImageJ sample image (NIH) | Public domain |
| [Blood cells](https://commons.wikimedia.org/wiki/File:Red_White_Blood_cells.jpg) | Electron Microscopy Facility, NCI-Frederick | Public domain |

## 🔒 Data and privacy
The data in this repository come from one anonymised participant, referred to as **Participant 8**. No name or other identifying information is included, and the original microscope photo is not published. The data are shared to make the notebook reproducible; please do not try to re-identify the participant.

## License
Code: [MIT](LICENSE). Saliva data: shared for research and educational use only. Other images: public domain, see above.
