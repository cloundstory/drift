# -*- coding: utf-8 -*-
"""
drift — cloud over the whole world for the globe (?gl=1). Standard library only, like fetch_wind.py.

NOAA publishes the GFS forecast as public files with an index of byte ranges, so the three cloud layers (low, middle, high)
are read alone: about 195 KB in, one map of about 20 KB out. No Open-Meteo calls.
Runs after the wind in the same 6-hourly job. The map is the forecast for the middle of those 6 hours.
It writes wind/clouds-<hash>.bin, then wind/clouds.json; the wind files are never touched, and on any error nothing changes.

NOAA open data: free to use, credit asked for, and altered data must not be presented as the original (the app says "adapted from").
https://registry.opendata.aws/noaa-gfs-bdp-pds/
"""
import hashlib
import json
import os
import re
import tempfile
import urllib.error
import urllib.request
import zlib
from datetime import datetime, timedelta, timezone
import struct


def _sm(b):                      # sign and magnitude, as GRIB2 writes negatives
    v = int.from_bytes(b, 'big')
    top = 1 << (8 * len(b) - 1)
    return -(v & (top - 1)) if v & top else v


class _Bits:
    def __init__(self, b):
        self.b, self.p = b, 0

    def take(self, n, count):
        """count numbers of n bits each"""
        if n == 0 or count == 0:
            return [0] * count
        p, end = self.p, self.p + n * count
        a, z = p >> 3, (end + 7) >> 3
        s = bin(int.from_bytes(b'\1' + self.b[a:z], 'big'))[3:]
        o = p & 7
        self.p = end
        return [int(s[i:i + n], 2) for i in range(o, o + n * count, n)]

    def align(self):
        self.p = (self.p + 7) & ~7


def decode(g):
    """one GRIB2 message -> (values, nx, ny, first latitude, first longitude)"""
    if g[:4] != b'GRIB' or g[7] != 2 or g[-4:] != b'7777':
        raise ValueError('not one whole GRIB2 message')
    p, sec = 16, {}
    while g[p:p + 4] != b'7777':
        n = int.from_bytes(g[p:p + 4], 'big')
        sec[g[p + 4]] = g[p:p + n]
        p += n
    s3, s5, s6, s7 = sec[3], sec[5], sec[6], sec[7]
    nx, ny = struct.unpack('>II', s3[30:38])
    la, lo = _sm(s3[46:50]) / 1e6, _sm(s3[50:54]) / 1e6
    if struct.unpack('>H', s5[9:11])[0] != 3 or s6[5] != 255 or s3[71] != 0 or s5[22] != 0:
        raise ValueError('unexpected packing, bitmap or scan order')
    npts = int.from_bytes(s5[5:9], 'big')
    R = struct.unpack('>f', s5[11:15])[0]
    E, D, nb = _sm(s5[15:17]), _sm(s5[17:19]), s5[19]
    ng, wref, wbits, lref, linc, llast, lbits, order, extra = struct.unpack('>IBBIBIBBB', s5[31:49])
    q = 5
    first = []
    for _ in range(order):
        first.append(_sm(s7[q:q + extra])); q += extra
    least = _sm(s7[q:q + extra]); q += extra
    B = _Bits(s7[q:])
    ref = B.take(nb, ng); B.align()
    wid = [wref + w for w in B.take(wbits, ng)]; B.align()
    ln = [lref + linc * l for l in B.take(lbits, ng)]; B.align()
    ln[-1] = llast
    if sum(ln) != npts or npts != nx * ny:
        raise ValueError('group lengths do not add up')
    v = []
    for r, w, l in zip(ref, wid, ln):
        v += [r + x for x in B.take(w, l)]
    v[:order] = first
    if order == 1:
        for i in range(1, npts):
            v[i] += least + v[i - 1]
    elif order == 2:
        for i in range(2, npts):
            v[i] += least + 2 * v[i - 1] - v[i - 2]
    k, d = 2.0 ** E, 10.0 ** -D
    return [(R + x * k) * d for x in v], nx, ny, la, lo


def veil(low, mid, high, nx=360, ny=181):
    """three cover maps in % -> how much cloud one sees, 0..15 per cell, softened over the neighbours (the packed maps are nearly on/off)"""
    a = [1 - (1 - .75 * l / 100) * (1 - .70 * m / 100) * (1 - .35 * h / 100) for l, m, h in zip(low, mid, high)]
    side = [a[r + (i - 1) % nx] + 2 * a[r + i] + a[r + (i + 1) % nx] for r in range(0, nx * ny, nx) for i in range(nx)]
    out = bytearray()
    for y in range(ny):
        u, r, d = max(0, y - 1) * nx, y * nx, min(ny - 1, y + 1) * nx
        out += bytes(min(15, max(0, round((side[u + i] + 2 * side[r + i] + side[d + i]) / 16 * 15))) for i in range(nx))
    return bytes(out)


def pack(v):
    """two cells to a byte (first cell in the high half), zlib"""
    v = bytes(v) + b'\0' * (len(v) % 2)
    return zlib.compress(bytes(v[i] << 4 | v[i + 1] for i in range(0, len(v), 2)), 9)


OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wind')
BASE = 'https://noaa-gfs-bdp-pds.s3.amazonaws.com/'
LAYERS = (('LCDC', 'low cloud layer'), ('MCDC', 'middle cloud layer'), ('HCDC', 'high cloud layer'))
NX, NY = 360, 181


def get(path, span=None):
    head = {'User-Agent': 'drift-wind-cache/1'}
    if span:
        head['Range'] = 'bytes=%d-%d' % span
    with urllib.request.urlopen(urllib.request.Request(BASE + path, headers=head), timeout=40) as r:
        if span and r.status != 206:
            raise ValueError('server ignored the byte range')
        return r.read()


def spans(idx):
    """index text -> byte range of each layer's instant forecast (not the average over the last hours)"""
    rows = [l.split(':') for l in idx.strip().split('\n')]
    out = []
    for name, level in LAYERS:
        i = next(i for i, r in enumerate(rows) if r[3] == name and r[4] == level and re.fullmatch(r'\d+ hour fcst', r[5]))
        out.append((int(rows[i][1]), int(rows[i + 1][1]) - 1))
    return out


def candidates(now):
    """(run, forecast hour, moment shown), newest run first; a run is complete some hours after its own time"""
    shown = now.replace(hour=now.hour // 3 * 3, minute=0, second=0, microsecond=0) + timedelta(hours=3)
    run = now.replace(hour=now.hour // 6 * 6, minute=0, second=0, microsecond=0)
    for k in range(5):
        r = run - timedelta(hours=6 * k)
        yield r, int((shown - r).total_seconds() // 3600), shown


def build(now, read=get):
    for run, hour, shown in candidates(now):
        path = run.strftime('gfs.%Y%m%d/%H/atmos/gfs.t%Hz.pgrb2.1p00.f') + '%03d' % hour
        try:
            idx = read(path + '.idx').decode('ascii')
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                continue                                   # this run is not out yet
            raise
        maps = []
        for span in spans(idx):
            v, nx, ny, la, lo = decode(read(path, span))
            if (nx, ny, la, lo) != (NX, NY, 90.0, 0.0) or min(v) < -.5 or max(v) > 100.5:
                raise ValueError('unexpected grid or values')
            maps.append(v)
        cells = veil(*maps)
        if not .05 < sum(cells) / len(cells) / 15 < .95:
            raise ValueError('a world of no cloud, or nothing else')
        data = pack(cells)
        digest = hashlib.sha256(data).hexdigest()
        stamp = '%Y-%m-%dT%H:%M'
        return dict(v=1, source='NOAA GFS', run=run.strftime(stamp), valid=shown.strftime(stamp), nx=NX, ny=NY,
                    file='clouds-' + digest[:16] + '.bin', sha256=digest, bytes=len(data)), data
    raise SystemExit('no GFS run found')


def write(name, data, out):
    fd, staged = tempfile.mkstemp(prefix='.clouds-', dir=out)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
        os.replace(staged, os.path.join(out, name))
    finally:
        if os.path.exists(staged):
            os.unlink(staged)


def publish(man, data, out=OUT):
    keep = {man['file']}
    try:
        with open(os.path.join(out, 'clouds.json'), encoding='utf-8') as f:
            keep.add(json.load(f)['file'])                 # an open app may still ask for the last one
    except (OSError, ValueError, KeyError, TypeError):
        pass
    write(man['file'], data, out)
    write('clouds.json', json.dumps(man, separators=(',', ':')).encode('ascii'), out)
    for name in os.listdir(out):
        if re.fullmatch(r'clouds-[0-9a-f]{16}\.bin', name) and name not in keep:
            os.unlink(os.path.join(out, name))


if __name__ == '__main__':
    made, packed = build(datetime.now(timezone.utc))
    publish(made, packed)
    print('%(file)s  %(bytes)d bytes  GFS run %(run)s, shown for %(valid)s UTC' % made)
