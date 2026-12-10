"""Turn five microscope images into note data for Cell Music (web/cells.json).

Run from the repository root:  python tools/make_cells.py

Each detected shape (a "cell") becomes one note, with the same mapping as the
original notebook: height -> pitch, darkness -> loudness, area -> length,
left-to-right position -> time, colour family -> instrument.
"""
import json, csv, ast
import cv2, numpy as np
from scipy.spatial import KDTree
from skimage.segmentation import felzenszwalb
from skimage.measure import regionprops

COLOR_NAMES = [("black",(0,0,0)),("white",(255,255,255)),("red",(255,0,0)),("lime",(0,255,0)),
 ("blue",(0,0,255)),("yellow",(255,255,0)),("cyan",(0,255,255)),("magenta",(255,0,255)),
 ("silver",(192,192,192)),("gray",(128,128,128)),("maroon",(128,0,0)),("olive",(128,128,0)),
 ("green",(0,128,0)),("purple",(128,0,128)),("teal",(0,128,128)),("navy",(0,0,128)),
 ("orange",(255,165,0)),("pink",(255,192,203)),("brown",(165,42,42)),("beige",(245,245,220)),
 ("chocolate",(210,105,30)),("gold",(255,215,0)),("darkred",(139,0,0)),("darkgreen",(0,100,0)),
 ("darkblue",(0,0,139)),("violet",(238,130,238)),("indigo",(75,0,130)),("coral",(255,127,80)),
 ("salmon",(250,128,114)),("khaki",(240,230,140)),("orchid",(218,112,214)),("plum",(221,160,221)),
 ("gainsboro",(220,220,220)),("peru",(205,133,63))]
TREE = KDTree([c for _, c in COLOR_NAMES])
def color_name(rgb): return COLOR_NAMES[TREE.query(rgb)[1]][0]
def lum(rgb): r, g, b = rgb; return 0.2126*r + 0.7152*g + 0.0722*b

def poly(mask, W, H):
    cs, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    c = max(cs, key=cv2.contourArea)
    eps = 0.004 * cv2.arcLength(c, True)
    c = cv2.approxPolyDP(c, eps, True).reshape(-1, 2)
    return [v for p in c for v in (round(p[0]/W, 4), round(p[1]/H, 4))]

def cell(i, mask, rgb_img, W, H, color=None):
    m = mask.astype(np.uint8)
    x, y, w, h = cv2.boundingRect(m)
    if color is None:
        color = tuple(int(v) for v in cv2.mean(rgb_img, mask=m)[:3])
    return {"n": i, "x": round((x + w/2)/W, 4), "y": round((y + h/2)/H, 4),
            "area": int(m.sum()), "rgb": list(color), "lum": round(lum(color), 1),
            "family": color_name(color), "poly": poly(m, W, H)}

# --- four public images: graph-based segmentation inside the foreground ---
CFG = {'diatoms': ('gray', 400, 120), 'pollen': ('gray', 300, 150),
       'endothelial': ('gray', 250, 80), 'blood': ('sat', 900, 150)}

def public(name):
    ch, scale, amin = CFG[name]
    bgr = cv2.imread(f'web/img/{name}.jpg'); rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    H, W = rgb.shape[:2]
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    c = hsv[..., 1] if ch == 'sat' else cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    _, fg = cv2.threshold(cv2.GaussianBlur(c, (5, 5), 0), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    seg = np.where(fg, felzenszwalb(rgb, scale=scale, sigma=0.8, min_size=amin) + 1, 0)
    rs = sorted([r for r in regionprops(seg) if r.area >= amin], key=lambda r: -r.area)[:160]
    cells = [cell(0, seg == r.label, rgb, W, H) for r in rs]
    return W, H, cells

# --- Participant 8: the exact contours and colours from the original notebook ---
def saliva():
    root = ''
    img = cv2.imread(root + 'PARTICIPANT_8_contours_3.png', cv2.IMREAD_UNCHANGED)
    gray = cv2.cvtColor(img[..., :3], cv2.COLOR_BGR2GRAY)
    if img.shape[2] == 4:  # transparent background -> white
        gray = np.where(img[..., 3] < 10, 255, gray).astype(np.uint8)
    _, b = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY_INV)
    cs, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cs = [c for _, c in sorted(zip([cv2.boundingRect(c) for c in cs], cs), key=lambda t: t[0][0])]
    rows = {int(r['Number']): r for r in csv.DictReader(open(root + 'PARTICIPANT_8_contours_colors_luminosity_5.csv'))}
    H, W = gray.shape
    out = []
    for i, c in enumerate(cs, 1):
        m = np.zeros_like(gray); cv2.drawContours(m, [c], -1, 1, -1)
        color = ast.literal_eval(rows[i]['Color_Average'])
        out.append(cell(i, m.astype(bool), None, W, H, color))
    return W, H, out

META = {
 'saliva': dict(title='Saliva crystals', who='Participant 8', subtitle='Dried saliva under the microscope · the original portrait',
   credit='Romina Romay — bio-data music portrait (anonymised participant)', license='MIT (this repository)', url=''),
 'diatoms': dict(title='Antarctic diatoms', subtitle='Living between sea-ice crystals, McMurdo Sound',
   credit='Prof. Gordon T. Taylor, Stony Brook University — NOAA Corps Collection (corp2365)', license='Public domain',
   url='https://commons.wikimedia.org/wiki/File:Diatoms_through_the_microscope.jpg'),
 'pollen': dict(title='Pollen grains', subtitle='Sunflower, morning glory, lily and more · electron microscope',
   credit='Dartmouth College Electron Microscope Facility', license='Public domain',
   url='https://commons.wikimedia.org/wiki/File:Misc_pollen.jpg'),
 'endothelial': dict(title='Endothelial cells', subtitle='Nuclei (blue), microtubules (green), actin (red) · fluorescence',
   credit='ImageJ sample image (NIH), from a Molecular Probes demo slide', license='Public domain',
   url='https://commons.wikimedia.org/wiki/File:FluorescentCells.jpg'),
 'blood': dict(title='Blood cells', subtitle='Red cell, platelet and white cell · coloured electron microscope',
   credit='Electron Microscopy Facility, National Cancer Institute at Frederick (NCI-Frederick)', license='Public domain',
   url='https://commons.wikimedia.org/wiki/File:Red_White_Blood_cells.jpg'),
}

def regroup(cells, k=6):
    """Group cells into up to k colour families (k-means in Lab space) and name
    each family after the nearest CSS colour, so each image gets its own palette."""
    from matplotlib.colors import CSS4_COLORS, to_rgb
    names = [(n, np.array(to_rgb(v)) * 255) for n, v in CSS4_COLORS.items()]
    lab = lambda rgb: cv2.cvtColor(np.uint8([[rgb]]), cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32)
    cv2.setRNGSeed(0)                                  # same families on every run
    X = np.array([lab(c['rgb']) for c in cells], np.float32)
    k = min(k, len(cells))
    _, labels, centers = cv2.kmeans(X, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, 0.5), 8, cv2.KMEANS_PP_CENTERS)
    used = set()
    fam = {}
    for j, ctr in enumerate(centers):
        rgb = cv2.cvtColor(np.uint8([[ctr]]), cv2.COLOR_LAB2RGB)[0, 0].astype(float)
        for n, v in sorted(names, key=lambda t: np.sum((t[1] - rgb) ** 2)):
            if n not in used and 'grey' not in n: used.add(n); fam[j] = n; break
    for c, l in zip(cells, labels.ravel()): c['family'] = fam[int(l)]

if __name__ == '__main__':
    data = []
    for key in ['saliva', 'diatoms', 'pollen', 'endothelial', 'blood']:
        W, H, cells = saliva() if key == 'saliva' else public(key)
        if key != 'saliva':
            regroup(cells)
            cells.sort(key=lambda c: c['x'])          # numbered left to right, like the notebook
            for i, c in enumerate(cells, 1): c['n'] = i
        fams = {}
        for c in cells: fams[c['family']] = fams.get(c['family'], 0) + 1
        data.append(dict(key=key, w=W, h=H, **META[key], cells=cells))
        print(key, W, H, len(cells), sorted(fams.items(), key=lambda t: -t[1]))
    json.dump(data, open('web/cells.json', 'w'), separators=(',', ':'))
    import os; print('json KB', os.path.getsize('web/cells.json') // 1024)
