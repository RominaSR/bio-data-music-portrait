"""Prepare VS Chamber Orchestra CE samples (CC0) for Cell Music: pick one dynamic layer, detect
the real pitch, trim, fade, normalise loudness, encode to small mono MP3s + a manifest."""
import os, re, glob, json, subprocess, numpy as np, soundfile as sf
from sample_pitch import f0, name_midi
OUT = 'out'
INST = {  # name: (folder, filename filter, trim seconds, octave offset of the names)
  'Violins':      ('Strings/Violin Section/susVib', '_v2', 6.0, 12),
  'Violas':       ('Strings/Viola Section/susvib', '_v2_1', 6.0, 12),
  'Cellos':       ('Strings/Cello Section/susvib', '_v3_1', 6.0, 12),
  'Harp':         ('Strings/Harp', '', 4.5, 0),
  'Flute':        ('Woodwinds/Flute/susvib', '_v1_1', 6.0, 12),
  'Oboe':         ('Woodwinds/Oboe/Vib', '_v3_', 6.0, 12),
  'Clarinet':     ('Woodwinds/Clarinet/susLong', '_v2_', 6.0, 12),
  'Bassoon':      ('Woodwinds/Bassoon/vib', '_v2_1', 6.0, 12),
  'Horn':         ('Brass/F Horn/sus', '_v2_1', 6.0, 12),
  'Marimba':      ('Percussion/Marimba', '', 3.0, 12),
  'Glockenspiel': ('Percussion/Glock', '', 3.5, 12),
  'Piano':        ('Keys/Upright Piano', 'dyn2_rr1', 5.0, None),
}
manifest = {}
for inst, (folder, filt, trim, off) in INST.items():
    files = sorted(f for f in glob.glob(f'vsco/{folder}/*.wav') if filt in os.path.basename(f))
    notes = {}
    for fn in files:
        if off is None:                                      # piano: NNN -> MIDI 21 + 2*NNN
            midi = 21 + 2 * int(re.search(r'_(\d{3})\.wav', fn).group(1))
            if midi % 4 != 1: continue                       # one sample every 4 semitones is enough
        else:
            n = name_midi(fn)
            if n is None: continue
            midi = n + off
        if midi in notes: continue
        notes[midi] = fn
    os.makedirs(f'{OUT}/{inst}', exist_ok=True)
    kept = []
    for midi, fn in sorted(notes.items()):
        y, sr = sf.read(fn, always_2d=True); y = y.mean(1)
        a = max(0, np.argmax(np.abs(y) > 0.02 * np.abs(y).max()) - int(0.005 * sr))   # cut silence before the attack
        y = y[a: a + int(trim * sr)]
        fade = int(0.4 * sr); y[-fade:] *= np.linspace(1, 0, fade) ** 2
        body = y[: int(1.5 * sr)]
        rms = np.sqrt(np.mean(body ** 2)) or 1
        y = y * (10 ** (-20 / 20) / rms)                      # same loudness for every sample
        y = np.clip(y, -0.98, 0.98)
        tmp = f'/tmp/s.wav'; sf.write(tmp, y.astype(np.float32), sr)
        out = f'{OUT}/{inst}/{midi}.mp3'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-ac', '1', '-ar', '44100', '-b:a', '64k', out], check=True)
        kept.append(midi)
    manifest[inst] = kept
    print(f'{inst:13s} {len(kept):2d} notes, MIDI {kept[0]}–{kept[-1]}')
json.dump(manifest, open(f'{OUT}/manifest.json', 'w'))
