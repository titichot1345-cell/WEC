#!/usr/bin/env python3
"""Generate SI-scale closed centerlines from the checked-in ODbL source subset.

No network or non-standard dependencies. Data-only output licensed separately
from the game code. Points are [east_m, south_m, height_m] for a Three.js world.
"""
import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/tracks/centerlines-source.json"
OUTPUT = ROOT / "data/tracks/catalog.json"

REAL = {
    "laguna-seca": {
        "name": "Laguna Seca", "country": "United States", "direction": "counterclockwise",
        "officialLength": 3602, "width": 12,
        "officialSource": "https://www.imsa.com/events/2026-weathertech-raceway-laguna-seca?tab=circuit",
        "start": [-121.75775, 36.58455], "description": "Monterey road course · elevation and Corkscrew; OSM-derived approximation.",
    },
    "spa": {
        "name": "Spa-Francorchamps", "country": "Belgium", "direction": "clockwise",
        "officialLength": 7004, "width": 13,
        "officialSource": "https://www.spa-francorchamps.be/fr/news/96_les-virages-du-circuit-de-spa-francorchamps",
        "start": [5.9647, 50.4446], "description": "Ardennes GP road course · undulating OSM-derived approximation.",
    },
    "le-mans": {
        "name": "Le Mans", "country": "France", "direction": "clockwise",
        "officialLength": 13626, "width": 12,
        "officialSource": "https://www.24h-lemans.com/en/news/everything-you-need-to-know-about-the-24-hours-of-le-mans-54421",
        "start": [0.2075969, 47.9509991], "description": "Circuit de la Sarthe · long public-road lap; OSM-derived approximation.",
    },
    "fuji": {
        "name": "Fuji Speedway", "country": "Japan", "direction": "clockwise",
        "officialLength": 4563, "width": 15,
        "officialSource": "https://www.fiawec.com/en/news/how-to-watch-the-6-hours-of-fuji-2026-preview-and-guide/13808",
        "start": [138.9266601, 35.3719053], "description": "Fuji Grand Prix layout · long main straight; OSM-derived approximation.",
    },
    "portimao": {
        "name": "Portimão", "country": "Portugal", "direction": "clockwise",
        "officialLength": 4653, "width": 14,
        "officialSource": "https://portal.fpak.pt/pub/doc/2929/389194",
        "start": [-8.6289943, 37.2270619], "description": "Algarve Grand Prix layout · elevation changes; OSM-derived approximation.",
    },
    "catalunya": {
        "name": "Barcelona-Catalunya", "country": "Spain", "direction": "clockwise",
        "officialLength": 4657, "width": 12,
        "officialSource": "https://www.fia.com/system/files/decision-document/2026_barcelona-catalunya_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_and_emergency_exits_map.pdf",
        "start": [2.2604995, 41.56917], "description": "Barcelona Grand Prix layout · OSM-derived approximation.",
    },
}


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def length(points):
    return sum(dist(a, b) for a, b in zip(points, points[1:] + points[:1]))


def interpolate(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


def joined_cycle(ways):
    # Exclude the distinctly named alternative motorcycle configuration.
    ways = [w for w in ways if w.get("name") != "Moto layout"]
    endpoints = {}
    for i, way in enumerate(ways):
        for p in (way["coords"][0], way["coords"][-1]):
            endpoints.setdefault(tuple(p[:2]), []).append(i)
    if not endpoints or any(len(v) != 2 for v in endpoints.values()):
        raise ValueError("Expected an unambiguous closed loop (every endpoint degree 2)")
    used = {0}
    path = list(ways[0]["coords"])
    while len(used) < len(ways):
        tail = tuple(path[-1][:2])
        candidates = [i for i in endpoints[tail] if i not in used]
        if len(candidates) != 1:
            raise ValueError("Multiple or disconnected cycles")
        i = candidates[0]
        coords = ways[i]["coords"]
        if tuple(coords[0][:2]) != tail:
            coords = coords[::-1]
        path.extend(coords[1:])
        used.add(i)
    if path[-1][:2] != path[0][:2]:
        raise ValueError("Loop is not closed")
    return path[:-1]


def project(coords, ref_lon, ref_lat, min_alt):
    # WGS84 local tangent plane (ellipsoidal meridional/prime-vertical radii).
    a = 6378137.0
    e2 = 6.69437999014e-3
    phi = math.radians(ref_lat)
    den = math.sqrt(1 - e2 * math.sin(phi) ** 2)
    N = a / den
    M = a * (1 - e2) / den ** 3
    return [[math.radians(lon - ref_lon) * N * math.cos(phi),
             -math.radians(lat - ref_lat) * M, alt - min_alt] for lon, lat, alt in coords]


def densify(points, spacing=5):
    dense = []
    for a, b in zip(points, points[1:] + points[:1]):
        subdivisions = max(1, math.ceil(dist(a, b) / spacing))
        dense.extend(interpolate(a, b, j / subdivisions) for j in range(subdivisions))
    return dense


def smooth(points, passes=2):
    # Light local smoothing: preserve scale without forcing official length.
    for _ in range(passes):
        points = [[0.18 * prev[c] + 0.64 * p[c] + 0.18 * nxt[c] for c in range(3)]
                  for prev, p, nxt in zip(points[-1:] + points[:-1],
                                           points, points[1:] + points[:1])]
    return points


def resample(points, spacing=6):
    spans = [dist(a, b) for a, b in zip(points, points[1:] + points[:1])]
    total = sum(spans)
    count = max(12, math.ceil(total / spacing))
    result, edge, walked = [], 0, 0.0
    for i in range(count):
        at = i * total / count
        while edge < len(spans) - 1 and walked + spans[edge] <= at:
            walked += spans[edge]
            edge += 1
        t = (at - walked) / spans[edge] if spans[edge] > 1e-9 else 0
        result.append(interpolate(points[edge], points[(edge + 1) % len(points)], t))
    return result


def clockwise(points):
    # In x-east / z-south, signed area is the inverse of geographic east/north.
    return sum(a[0] * b[1] - b[0] * a[1]
               for a, b in zip(points, points[1:] + points[:1])) > 0


def real_track(source):
    info = REAL[source["id"]]
    coords = joined_cycle(source["ways"])
    lon = sum(p[0] for p in coords) / len(coords)
    lat = sum(p[1] for p in coords) / len(coords)
    min_alt = min(p[2] for p in coords)
    raw = project(coords, lon, lat, min_alt)
    points = resample(smooth(densify(raw)), spacing=6)
    if clockwise(points) != (info["direction"] == "clockwise"):
        points.reverse()
    start = project([[*info["start"], min_alt]], lon, lat, min_alt)[0]
    i = min(range(len(points)), key=lambda j: dist(points[j], start))
    points = points[i:] + points[:i]
    actual = length(points)
    error_pct = 100 * (actual - info["officialLength"]) / info["officialLength"]
    if abs(error_pct) > 2.0:
        raise ValueError(f"{source['id']}: length error {error_pct:.2f}% exceeds tolerance")
    return {
        "id": source["id"], "name": info["name"], "country": info["country"],
        "description": info["description"],
        "source": "https://github.com/chendo/opentrackdata/blob/main/" + source["sourceFile"],
        "sourceBlobSHA": source["gitBlobSHA"],
        "license": "ODbL 1.0", "attribution": source["attribution"],
        "accuracy": "Estimated centerline from OSM and DEM; constant assumed width; not surveyed or laser-scanned.",
        "officialLength": info["officialLength"], "officialSource": info["officialSource"],
        "width": info["width"], "widthStatus": "Estimated",
        "direction": info["direction"], "startStatus": "Estimated front straight timing line",
        "geometryStatus": "Estimated", "elevationStatus": "Estimated DEM",
        "bankingStatus": "Unknown",
        "pitLaneStatus": "Estimated synthetic pit corridor beside the start straight; not surveyed.",
        "rawCenterlineLength": round(length(raw), 1),
        "generatedLength": round(actual, 1), "lengthErrorPercent": round(error_pct, 3),
        "points": [[round(x, 3) for x in p] for p in points],
    }


def training_track():
    # Original design. Knot positions are local art/engineering choices, not a real venue.
    knots = [[-110, 145, 0], [110, 145, 0], [200, 105, 1],
             [220, 15, 3], [145, -65, 5], [55, -45, 4],
             [10, -145, 6], [-100, -185, 3], [-195, -115, 1],
             [-220, -20, 0], [-195, 75, 0]]
    spline = []
    for i in range(len(knots)):
        p0, p1, p2, p3 = [knots[(i + d) % len(knots)] for d in (-1, 0, 1, 2)]
        n = max(8, math.ceil(dist(p1, p2) / 2))
        for j in range(n):
            t = j / n
            spline.append([0.5 * (2*p1[c] + (-p0[c]+p2[c])*t +
                                  (2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t*t +
                                  (-p0[c]+3*p1[c]-3*p2[c]+p3[c])*t*t*t)
                           for c in range(3)])
    points = resample(spline, spacing=4)
    if clockwise(points):
        points.reverse()
    # Place the virtual start line at the center of the longest sweeping straight.
    start = min(range(len(points)), key=lambda i: dist(points[i], [0, 145, 0]))
    points = points[start:] + points[:start]
    return {
        "id": "clayridge", "name": "Clayridge Training Circuit", "country": "Fictional",
        "description": "Original short mixed-speed training circuit.",
        "source": "Original procedural spline from WEC scripts/generate_tracks.py",
        "license": "Original WEC project", "accuracy": "Fictional, dimensions defined by procedural design.",
        "officialLength": None, "generatedLength": round(length(points), 1),
        "width": 14, "widthStatus": "Design", "direction": "counterclockwise",
        "startStatus": "Design", "geometryStatus": "Fictional",
        "elevationStatus": "Design", "bankingStatus": "Unknown",
        "pitLaneStatus": "Original synthetic pit corridor beside the training straight.",
        "points": [[round(x, 3) for x in p] for p in points],
    }


def build():
    data = json.loads(SOURCE.read_text())
    return [training_track(), *[real_track(s) for s in data]]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify tracked data matches generator.")
    opts = parser.parse_args()
    tracks = build()
    encoded = json.dumps(tracks, ensure_ascii=False, separators=(",", ":")) + "\n"
    if opts.check:
        if OUTPUT.read_text() != encoded:
            raise SystemExit("catalog.json differs from deterministic generation")
    else:
        OUTPUT.write_text(encoded)
    for t in tracks:
        print(f"{t['id']}: {len(t['points'])} vertices; {t['generatedLength']}m; error {t.get('lengthErrorPercent','n/a')}%")


if __name__ == "__main__":
    main()
