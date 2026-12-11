import os, re, glob, subprocess, json, numpy as np, soundfile as sf
from collections import Counter
NOTE = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def name_midi(fn):
    m = re.search(r'_([A-G])(#?)(-?\d)(?=[_.])', os.path.basename(fn))
    if not m: return None
    return 12 * (int(m.group(3)) + 1) + NOTE[m.group(1)] + (1 if m.group(2) else 0)
def f0(fn):
    y, sr = sf.read(fn, always_2d=True); y = y.mean(1)
    a = np.argmax(np.abs(y) > 0.1 * np.abs(y).max())
    seg = y[a + int(0.3 * sr): a + int(0.3 * sr) + 8192]
    if len(seg) < 4096: seg = y[a: a + 8192]
    seg = seg - seg.mean(); seg *= np.hanning(len(seg))
    ac = np.fft.irfft(np.abs(np.fft.rfft(seg, 4 * len(seg))) ** 2)[:len(seg)]
    lo, hi = int(sr / 2500), int(sr / 25)
    lag = lo + np.argmax(ac[lo:hi])
    # prefer the smallest lag with a strong peak (avoid octave errors)
    for k in range(lo, hi):
        if ac[k] > 0.85 * ac[lag] and ac[k] >= ac[k - 1] and ac[k] >= ac[k + 1]: lag = k; break
    return 69 + 12 * np.log2(sr / lag / 440), len(y) / sr
