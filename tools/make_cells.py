"""Turn three microscope images into note data for Cell Music (web/cells.json).

Run from the repository root:  python tools/make_cells.py

Each object becomes one note. The notebook's mapping is kept (height -> pitch,
darkness -> loudness, area -> length, position -> time, family -> instrument);
shape measures (roundness, elongation, spikiness) also shape the sound.
"""
import json, csv, ast, math, os
import cv2, numpy as np
from scipy import ndimage as ndi
from skimage.segmentation import watershed
from skimage.feature import peak_local_max
from skimage.measure import label, regionprops
from skimage.morphology import remove_small_objects

def clean(fg, close=5, min_area=150):
    fg = fg.astype(np.uint8)
    if close: fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close)))
    fg = ndi.binary_fill_holes(fg)
    fg = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    return remove_small_objects(fg, max_size=min_area)

def split(fg, h, markers=None):
    """Split touching objects only where the "neck" between them is deep enough (h-maxima of the
    distance map). Every connected piece keeps at least one seed, so nothing is dropped."""
    from skimage.morphology import h_maxima
    dist = ndi.gaussian_filter(ndi.distance_transform_edt(fg), 1.5)
    if markers is None:
        markers = label(h_maxima(dist, h))
        comp = label(fg)
        seeded = set(np.unique(comp[markers > 0]))
        nxt = markers.max() + 1
        for r in regionprops(comp):
            if r.label not in seeded:
                markers[tuple(np.array(r.coords[np.argmax(dist[tuple(r.coords.T)])]))] = nxt; nxt += 1
    return watershed(-dist, markers, mask=fg)

def otsu(ch, blur=5):
    ch = cv2.GaussianBlur(ch, (blur, blur), 0)
    t, m = cv2.threshold(ch, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU); return m > 0, t

def segment(name, img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    if name == 'pollen':
        _, t = otsu(gray, 7)
        fg = cv2.GaussianBlur(gray, (9, 9), 0) > 0.8 * t; fg = clean(fg, 7, 300); return split(fg, 5), 300
    if name == 'nuclei':
        b = img[..., 0].astype(int) - (img[..., 1].astype(int) + img[..., 2].astype(int)) // 2
        fg = cv2.GaussianBlur(np.clip(b, 0, 255).astype(np.uint8), (5, 5), 0) > 40
        fg = clean(fg, 3, 40)
        bb = ndi.gaussian_filter(np.clip(b, 0, 255).astype(float), 3)
        dist = ndi.distance_transform_edt(fg)
        score = bb / (bb.max() or 1) + dist / (dist.max() or 1)
        pk = peak_local_max(score, min_distance=7, labels=label(fg), exclude_border=False)
        mk = np.zeros(fg.shape, int); mk[tuple(pk.T)] = np.arange(1, len(pk) + 1)
        return watershed(-score, mk, mask=fg), 40


COLOR_NAMES = [("black",(0,0,0)),("white",(255,255,255)),("red",(255,0,0)),("lime",(0,255,0)),
 ("blue",(0,0,255)),("yellow",(255,255,0)),("cyan",(0,255,255)),("magenta",(255,0,255)),
 ("silver",(192,192,192)),("gray",(128,128,128)),("maroon",(128,0,0)),("olive",(128,128,0)),
 ("green",(0,128,0)),("purple",(128,0,128)),("teal",(0,128,128)),("navy",(0,0,128)),
 ("orange",(255,165,0)),("pink",(255,192,203)),("brown",(165,42,42)),("beige",(245,245,220)),
 ("chocolate",(210,105,30)),("gold",(255,215,0)),("darkred",(139,0,0)),("darkgreen",(0,100,0)),
 ("darkblue",(0,0,139)),("violet",(238,130,238)),("indigo",(75,0,130)),("coral",(255,127,80)),
 ("salmon",(250,128,114)),("khaki",(240,230,140)),("orchid",(218,112,214)),("plum",(221,160,221)),
 ("gainsboro",(220,220,220)),("peru",(205,133,63))]
lum = lambda rgb: 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]

def nearest_name(rgb):
    return min(COLOR_NAMES, key=lambda t: sum((a - b) ** 2 for a, b in zip(t[1], rgb)))[0]

def measure(mask, rgb_img, W, H, color=None):
    m = mask.astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)
    area = float(m.sum()); per = cv2.arcLength(c, True) or 1
    hull = cv2.contourArea(cv2.convexHull(c)) or 1
    (_, _), (a, b), _ = cv2.minAreaRect(c)
    x, y, w, h = cv2.boundingRect(c)
    if color is None:
        color = tuple(int(v) for v in cv2.mean(rgb_img, mask=m)[:3])
    simp = cv2.approxPolyDP(c, max(1.0, 0.0012 * per), True).reshape(-1, 2)
    return {"x": round((x + w / 2) / W, 4), "y": round((y + h / 2) / H, 4), "area": int(area),
            "rgb": list(color), "lum": round(lum(color), 1),
            "round": round(min(1.0, 4 * math.pi * cv2.contourArea(c) / per ** 2), 3),   # 1 = circle
            "long": round(1 - min(a, b) / (max(a, b) or 1), 3),                          # 0 = as wide as long
            "spiky": round(1 - min(1.0, cv2.contourArea(c) / hull), 3),                  # 0 = convex
            "poly": [v for p in simp for v in (round(p[0] / W, 4), round(p[1] / H, 4))]}

SHAPE_SWATCH = {"spiky": "#ff8fc0", "round": "#7fd6ff", "long": "#ffd27f", "small": "#b6a6ff",
                "cell": "#7ee08a", "nucleus": "#6f8bff"}
def shape_family(c, small):
    if c["area"] < small: return "small"
    if c["long"] > 0.55: return "long"
    if c["spiky"] > 0.12 or c["round"] < 0.55: return "spiky"
    return "round"

def colour_families(cells, k):
    """k-means on the cells' colours (Lab space); each family is named after the nearest CSS colour."""
    from matplotlib.colors import CSS4_COLORS, to_rgb
    names = [(n, np.array(to_rgb(v)) * 255) for n, v in CSS4_COLORS.items() if "grey" not in n]
    lab = lambda rgb: cv2.cvtColor(np.uint8([[rgb]]), cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32)
    X = np.array([lab(c["rgb"]) for c in cells], np.float32)
    cv2.setRNGSeed(0)
    _, labels, centers = cv2.kmeans(X, min(k, len(cells)), None,
                                    (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, 0.5), 8, cv2.KMEANS_PP_CENTERS)
    used, fam = set(), {}
    for j, ctr in enumerate(centers):
        rgb = cv2.cvtColor(np.uint8([[ctr]]), cv2.COLOR_LAB2RGB)[0, 0].astype(float)
        n = next(n for n, v in sorted(names, key=lambda t: np.sum((t[1] - rgb) ** 2)) if n not in used)
        used.add(n); fam[j] = n
    for c, l in zip(cells, labels.ravel()): c["family"] = c["swatch"] = fam[int(l)]

MIN_AREA = {"pollen": 300, "nuclei": 40}

def public(name):
    img = cv2.imread(f"web/img/{name}.jpg"); rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    H, W = rgb.shape[:2]
    labs = segment(name, img)[0]
    labs = labs if isinstance(labs, tuple) else (labs,)
    cells = []
    for li, L in enumerate(labs):
        for r in regionprops(L):
            if r.area < (MIN_AREA[name] if li == 0 else 40): continue
            c = measure(L == r.label, rgb, W, H)
            cells.append(c)
    return W, H, cells

def saliva():
    img = cv2.imread("PARTICIPANT_8_contours_3.png", cv2.IMREAD_UNCHANGED)
    gray = cv2.cvtColor(img[..., :3], cv2.COLOR_BGR2GRAY)
    if img.shape[2] == 4: gray = np.where(img[..., 3] < 10, 255, gray).astype(np.uint8)
    _, b = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY_INV)
    cs, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cs = sorted(cs, key=lambda c: cv2.boundingRect(c)[0])              # same numbering as the notebook
    rows = {int(r["Number"]): r for r in csv.DictReader(open("PARTICIPANT_8_contours_colors_luminosity_5.csv"))}
    names = {int(r["Number"]): r["Color_Average"] for r in csv.DictReader(open("PARTICIPANT_8_contours_colors_names_luminosity_6.csv"))}
    H, W = gray.shape
    cells = []
    for i, c in enumerate(cs, 1):
        m = np.zeros_like(gray); cv2.drawContours(m, [c], -1, 1, -1)
        color = ast.literal_eval(rows[i]["Color_Average"])
        cell = measure(m.astype(bool), None, W, H, color)
        cell["family"] = cell["swatch"] = names[i]                         # the notebook's colour names
        cells.append(cell)
    return W, H, cells

META = {
 "saliva": dict(title="Saliva crystals", who="Participant 8", subtitle="Dried saliva under the microscope · the original portrait",
   credit="Romina Romay, bio-data music portrait (anonymised participant)", license="MIT (this repository)", url="", groups="colour"),
 "pollen": dict(title="Pollen grains", subtitle="Sunflower, morning glory, lily and more · scanning electron microscope",
   credit="Dartmouth College Electron Microscope Facility", license="Public domain",
   url="https://commons.wikimedia.org/wiki/File:Misc_pollen.jpg", groups="shape"),
 "nuclei": dict(title="Cell nuclei", subtitle="Liver cancer cells (H4IIE): nuclei stained blue, over the light image · 400×",
   credit="Shinryuu (Wikimedia Commons)", license="Public domain",
   url="https://commons.wikimedia.org/wiki/File:H4IIE_cells_with_stained_nuclei.jpg", groups="colour"),
}

if __name__ == "__main__":
    data = []
    for key in META:
        W, H, cells = saliva() if key == "saliva" else public(key)
        if key != "saliva":
            if META[key]["groups"] == "colour": colour_families(cells, 5)
            elif META[key]["groups"] == "shape":
                small = 0.2 * np.median([c["area"] for c in cells])
                for c in cells: c["family"] = shape_family(c, small)
            for c in cells: c.setdefault("swatch", SHAPE_SWATCH.get(c["family"], c["family"]))
            for c in cells:
                if c["swatch"] == c["family"] and c["family"] in SHAPE_SWATCH: c["swatch"] = SHAPE_SWATCH[c["family"]]
            cells.sort(key=lambda c: (c["x"], c["y"]))                   # numbered left to right
        for i, c in enumerate(cells, 1): c["n"] = i
        fams = {}
        for c in cells: fams[c["family"]] = fams.get(c["family"], 0) + 1
        data.append(dict(key=key, w=W, h=H, **META[key], cells=cells))
        print(key, len(cells), sorted(fams.items(), key=lambda t: -t[1]))
    json.dump(data, open("web/cells.json", "w"), separators=(",", ":"))
    print("web/cells.json", os.path.getsize("web/cells.json") // 1024, "KB")
