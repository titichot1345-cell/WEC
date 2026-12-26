"""Offline track database geometry and provenance regression tests."""
import json
import math
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TRACKS = json.loads((ROOT / "data/tracks/catalog.json").read_text())


def distance(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def cross(a, b, c):
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


class TrackDataTests(unittest.TestCase):
    def test_catalog_regeneration(self):
        subprocess.run([sys.executable, str(ROOT / "scripts/generate_tracks.py"), "--check"],
                       cwd=ROOT, check=True, capture_output=True)

    def test_unique_ids_and_finite_closed_geometry(self):
        self.assertEqual(len(TRACKS), len({t["id"] for t in TRACKS}))
        for t in TRACKS:
            with self.subTest(track=t["id"]):
                p = t["points"]
                self.assertGreater(len(p), 100)
                self.assertTrue(all(len(x) == 3 and all(math.isfinite(v) for v in x) for x in p))
                self.assertNotEqual(p[0], p[-1])
                steps = [distance(a, b) for a, b in zip(p, p[1:] + p[:1])]
                self.assertGreater(min(steps), 1)
                self.assertLess(max(steps), 7)
                self.assertAlmostEqual(sum(steps), t["generatedLength"], delta=0.2)

    def test_reference_lengths_and_explicit_accuracy(self):
        real = [t for t in TRACKS if t["officialLength"] is not None]
        self.assertGreaterEqual(len(real), 2)
        for t in real:
            with self.subTest(track=t["id"]):
                self.assertLess(abs(t["generatedLength"] / t["officialLength"] - 1), 0.02)
                self.assertEqual(t["license"], "ODbL 1.0")
                self.assertEqual(t["widthStatus"], "Estimated")
                self.assertEqual(t["bankingStatus"], "Unknown")
                self.assertTrue(t["officialSource"].startswith("https://"))

    def test_candidate_venue_index_does_not_claim_unverified_tracks_are_playable(self):
        index = json.loads((ROOT / "data/tracks/venue-index.json").read_text())
        venues = index["venues"]
        self.assertEqual(len(venues), len({v["id"] for v in venues}))
        playable = {v["playableTrackId"] for v in venues if v["playableTrackId"]}
        self.assertEqual(playable, {t["id"] for t in TRACKS if t["officialLength"] is not None})
        for v in venues:
            if v["status"] == "candidate_unverified":
                self.assertIsNone(v["playableTrackId"])
                self.assertIsNone(v["officialLengthMetersVerified"])

    def test_direction(self):
        for t in TRACKS:
            p = t["points"]
            area = sum(a[0]*b[1] - a[1]*b[0] for a,b in zip(p, p[1:] + p[:1]))
            self.assertEqual(area > 0, t["direction"] == "clockwise")

    def test_no_proper_centerline_intersections(self):
        # The tested loops contain no non-neighbouring intersecting segments.
        # This does not certify the full-width road ribbon or surveyed barriers.
        for t in TRACKS:
            p = t["points"]
            segs = list(zip(p, p[1:] + p[:1]))
            for i,(a,b) in enumerate(segs):
                for j in range(i+2,len(segs)):
                    if i == 0 and j == len(segs)-1:
                        continue
                    c,d = segs[j]
                    if (max(a[0],b[0]) < min(c[0],d[0]) or
                        max(c[0],d[0]) < min(a[0],b[0]) or
                        max(a[1],b[1]) < min(c[1],d[1]) or
                        max(c[1],d[1]) < min(a[1],b[1])):
                        continue
                    self.assertFalse(cross(a,b,c)*cross(a,b,d) < 0 and
                                     cross(c,d,a)*cross(c,d,b) < 0,
                                     f"{t['id']}: segments {i} and {j} intersect")


if __name__ == "__main__":
    unittest.main()
