"""The cloud fetcher without a network: index, choice of run, publication."""
import json
import tempfile
import unittest
import urllib.error
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
import zlib
import fetch_clouds as fc

IDX = '\n'.join(['1:0:d=2026122300:PRMSL:mean sea level:9 hour fcst:',
                 '2:100:d=2026122300:LCDC:low cloud layer:9 hour fcst:', '3:200:d=2026122300:LCDC:low cloud layer:6-9 hour ave fcst:',
                 '4:300:d=2026122300:MCDC:middle cloud layer:6-9 hour ave fcst:', '5:400:d=2026122300:MCDC:middle cloud layer:9 hour fcst:',
                 '6:500:d=2026122300:HCDC:high cloud layer:9 hour fcst:', '7:600:d=2026122300:TCDC:entire atmosphere:9 hour fcst:'])
NOW = datetime(2026, 12, 23, 7, 40, tzinfo=timezone.utc)


class Clouds(unittest.TestCase):
    def test_instant_fields_only(self):
        self.assertEqual(fc.spans(IDX), [(100, 199), (400, 499), (500, 599)])

    def test_pack(self):
        self.assertEqual(zlib.decompress(fc.pack([15, 3, 10])), bytes([0xF3, 0xA0]))

    def build(self, value, missing=1, grid=(360, 181, 90.0, 0.0)):
        asked = []

        def read(path, span=None):
            asked.append(path)
            if span:
                return b'x'
            if len(asked) <= missing:
                raise urllib.error.HTTPError(path, 404, 'not yet', None, None)
            return IDX.encode()
        with patch.object(fc, 'decode', lambda b: ([value] * (360 * 181),) + grid):
            return fc.build(NOW, read), asked

    def test_falls_back_to_the_run_before(self):
        (man, data), asked = self.build(60.0)
        self.assertTrue(asked[0].endswith('gfs.20261223/06/atmos/gfs.t06z.pgrb2.1p00.f003.idx'))
        self.assertTrue(asked[1].endswith('gfs.20261223/00/atmos/gfs.t00z.pgrb2.1p00.f009.idx'))
        self.assertEqual((man['run'], man['valid']), ('2026-12-23T00:00', '2026-12-23T09:00'))
        self.assertEqual(len(zlib.decompress(data)), 360 * 181 // 2)

    def test_refuses_nonsense(self):
        for kw in (dict(value=500.0), dict(value=0.0), dict(value=60.0, grid=(180, 91, 90.0, 0.0))):
            with self.assertRaises(ValueError):
                self.build(**kw)
        with self.assertRaises(SystemExit):
            self.build(60.0, missing=99)

    def test_publish_keeps_the_previous_map_and_the_winds(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, 'th-0123456789abcdef.bin').write_bytes(b'wind')
            names = ['clouds-' + c * 16 + '.bin' for c in 'abc']
            for n in names:
                fc.publish({'file': n}, n.encode(), d)
            self.assertEqual({p.name for p in Path(d).iterdir()}, {'th-0123456789abcdef.bin', 'clouds.json', names[1], names[2]})
            self.assertEqual(json.loads(Path(d, 'clouds.json').read_text())['file'], names[2])


if __name__ == '__main__':
    unittest.main()
