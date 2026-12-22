"""Генерирует звуки и музыку PiskiWorld в public/sfx/*.mp3. Запуск: python3 tools/make_sounds.py"""
import os, subprocess, tempfile, wave
import numpy as np
from scipy import signal

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sfx')
rng = np.random.default_rng(7)


def t_(dur):
    return np.arange(int(SR * dur)) / SR


def env(dur, attack=0.003, decay=None, curve=6.0):
    t = t_(dur)
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    d = np.exp(-curve * t / (decay or dur))
    return a * d


def noise(dur):
    return rng.uniform(-1, 1, int(SR * dur))


def filt(x, kind, f, q=0.7):
    f = np.atleast_1d(f)
    nyq = SR / 2
    if kind == 'band':
        lo, hi = max(20, f[0] / (1 + 1 / q)), min(nyq * 0.95, f[0] * (1 + 1 / q))
        b, a = signal.butter(2, [lo / nyq, hi / nyq], 'band')
    else:
        b, a = signal.butter(2, min(f[0], nyq * 0.95) / nyq, 'low' if kind == 'low' else 'high')
    return signal.lfilter(b, a, x)


def sweep_low(x, f0, f1):
    # фильтр с плавно уходящей частотой: однополюсный, коэффициент меняется по времени
    n = len(x)
    f = f0 * (f1 / f0) ** (np.arange(n) / n)
    a = np.exp(-2 * np.pi * f / SR)
    y = np.empty(n)
    s = 0.0
    for i in range(n):
        s = (1 - a[i]) * x[i] + a[i] * s
        y[i] = s
    return y


def tone(dur, f0, f1=None, kind='sine', phase_noise=0):
    n = int(SR * dur)
    f = f0 if f1 is None else f0 * (f1 / f0) ** (np.arange(n) / n)
    ph = 2 * np.pi * np.cumsum(np.full(n, f) if np.isscalar(f) else f) / SR
    if phase_noise:
        ph += phase_noise * np.cumsum(rng.normal(0, 1, n)) / SR
    if kind == 'sine': return np.sin(ph)
    if kind == 'square': return np.sign(np.sin(ph)) * 0.6
    if kind == 'saw': return 2 * ((ph / (2 * np.pi)) % 1) - 1
    if kind == 'tri': return 2 * np.abs(2 * ((ph / (2 * np.pi)) % 1) - 1) - 1


def mix(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[:len(p)] += p
    return out


def at(x, delay):
    return np.concatenate([np.zeros(int(SR * delay)), x])


def reverb(x, size=0.4, wet=0.18):
    ir = noise(size) * np.exp(-6 * t_(size) / size)
    ir = filt(ir, 'low', 5000)
    y = signal.fftconvolve(x, ir)[: len(x) + int(SR * size)]
    y = y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))
    return mix(x, y * wet)


def finish(x, peak=0.9):
    x = np.tanh(x * 1.2)
    fade = min(len(x), int(SR * 0.01))
    x[-fade:] *= np.linspace(1, 0, fade)
    return x / (np.max(np.abs(x)) + 1e-9) * peak


def save(name, x, peak=0.9, rate='96k'):
    x = finish(x, peak) if peak else x
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        path = f.name
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-b:a', rate, os.path.join(OUT, name + '.mp3')], check=True)
    os.unlink(path)


# ---------- работа ----------
def chop():
    knock = filt(noise(0.12), 'band', 900, 2) * env(0.12, 0.001, 0.05)
    body = tone(0.15, 170, 90, 'tri') * env(0.15, 0.001, 0.06)
    return reverb(mix(knock * 1.2, body), 0.25, 0.12)

def mine():
    ping = mix(tone(0.4, 1980) * 0.5, tone(0.4, 2950) * 0.3, tone(0.4, 4400) * 0.15) * env(0.4, 0.001, 0.12)
    grit = filt(noise(0.08), 'high', 2500) * env(0.08, 0.001, 0.03)
    return reverb(mix(ping * 0.5, grit), 0.3, 0.2)

def build():
    hit = filt(noise(0.07), 'band', 1500, 3) * env(0.07, 0.001, 0.025)
    thud = tone(0.1, 330, 180, 'tri') * env(0.1, 0.001, 0.04)
    return reverb(mix(hit, thud * 0.7), 0.2, 0.1)

def craft():
    ring = mix(*[tone(0.9, f) * a for f, a in [(1180, .5), (2590, .25), (3770, .15), (5120, .08)]]) * env(0.9, 0.001, 0.3)
    clank = filt(noise(0.05), 'high', 3000) * env(0.05, 0.001, 0.015)
    return reverb(mix(ring * 0.6, clank), 0.5, 0.25)

def harvest():
    return filt(noise(0.25), 'band', 3000, 0.8) * env(0.25, 0.04, 0.12) * (0.6 + 0.4 * np.sin(2 * np.pi * 30 * t_(0.25)))

def cook():
    sizzle = filt(noise(0.7), 'high', 4000) * env(0.7, 0.06, 0.5) * (0.7 + 0.3 * rng.uniform(0, 1, int(SR * 0.7)) ** 8)
    return sizzle * 0.6

# ---------- оружие ----------
def gun(len_, lp0, lp1, thump, tail=0.4, wet=0.3):
    n = noise(len_)
    crack = sweep_low(n, lp0, lp1) * env(len_, 0.0008, len_ * 0.3)
    boom = tone(len_, thump, thump * 0.4) * env(len_, 0.001, len_ * 0.35)
    return reverb(mix(crack * 1.6, boom * 0.9), tail, wet)

def swish(f0, f1, dur=0.2):
    n = noise(dur)
    s = np.zeros_like(n)
    for k, f in enumerate(np.geomspace(f0, f1, 6)):
        part = filt(n, 'band', f, 3)
        w = np.zeros_like(n); a = k * len(n) // 6; w[a:a + len(n) // 3] = np.hanning(len(n) // 3)[: len(w[a:a + len(n) // 3])]
        s += part * w
    return s * env(dur, 0.02, dur * 0.7)

def bow():
    twang = tone(0.25, 230, 120, 'saw') * env(0.25, 0.002, 0.08)
    return mix(filt(twang, 'low', 1500), swish(2500, 900, 0.18) * 0.4)

def laser():
    z = mix(tone(0.25, 1700, 260, 'square'), tone(0.25, 1720, 270, 'saw') * 0.5) * env(0.25, 0.002, 0.12)
    return reverb(filt(z, 'low', 6000), 0.3, 0.2)

def claw():
    return filt(tone(0.16, 1300, 380, 'square'), 'low', 5000) * env(0.16, 0.002, 0.07)

def sword():
    return mix(swish(800, 4000, 0.2), at(mix(*[tone(0.4, f) * a for f, a in [(2200, .3), (3300, .15)]]) * env(0.4, 0.001, 0.12), 0.1) * 0.25)

def relic():
    hum = mix(tone(0.5, 440, 880), tone(0.5, 660, 1320) * 0.5) * env(0.5, 0.01, 0.25)
    return reverb(mix(swish(900, 5000, 0.22), hum * 0.3), 0.5, 0.3)

def punch():
    return mix(filt(noise(0.09), 'low', 600) * env(0.09, 0.001, 0.03), tone(0.1, 120, 60) * env(0.1, 0.001, 0.04))

def bite():
    return mix(filt(noise(0.15), 'band', 700, 4) * env(0.15, 0.002, 0.06), tone(0.2, 190, 90, 'saw') * env(0.2, 0.01, 0.1) * 0.3)

def turret():
    return gun(0.12, 5000, 600, 300, 0.15, 0.1)

def boom(dur=1.8):
    rumble = sweep_low(noise(dur), 2500, 40) * env(dur, 0.002, dur * 0.4)
    sub = tone(dur, 70, 22) * env(dur, 0.002, dur * 0.35)
    debris = at(filt(noise(0.8), 'band', 900, 1) * env(0.8, 0.05, 0.4), 0.15) * 0.3
    return reverb(mix(rumble * 1.4, sub * 1.2, debris), 1.2, 0.35)

def trap():
    return mix(tone(0.15, 900, 280, 'square') * env(0.15, 0.001, 0.05) * 0.4, filt(noise(0.1), 'high', 2500) * env(0.1, 0.001, 0.03))

# ---------- попадания и события ----------
def hit_blood():
    return filt(noise(0.12), 'band', 450, 2) * env(0.12, 0.002, 0.05)

def hit_oil():
    return mix(tone(0.2, 760, 520, 'square') * env(0.2, 0.001, 0.06) * 0.3, filt(noise(0.06), 'high', 3500) * env(0.06, 0.001, 0.02))

def hit_wall():
    return mix(filt(noise(0.15), 'low', 400) * env(0.15, 0.001, 0.06), tone(0.12, 90, 50) * env(0.12, 0.001, 0.05))

def hit_cover():
    return filt(noise(0.12), 'band', 1300, 1) * env(0.12, 0.002, 0.05) * 0.6

def tree():
    creak = tone(0.7, 180, 120, 'saw', phase_noise=400) * env(0.7, 0.15, 0.5) * 0.25
    rustle = filt(noise(0.8), 'band', 2500, 0.7) * env(0.8, 0.2, 0.5) * 0.4
    crash = at(mix(filt(noise(0.6), 'low', 500) * env(0.6, 0.002, 0.25), tone(0.4, 70, 40) * env(0.4, 0.002, 0.15)), 0.6)
    return reverb(mix(filt(creak, 'low', 1200), rustle, crash), 0.6, 0.2)

def rock():
    chunks = mix(*[at(filt(noise(0.15), 'band', 500 + k * 300, 2) * env(0.15, 0.001, 0.05), k * 0.06 + rng.uniform(0, 0.03)) for k in range(5)])
    return reverb(mix(chunks, tone(0.25, 100, 55, 'tri') * env(0.25, 0.001, 0.1) * 0.6), 0.4, 0.2)

def scrap():
    return reverb(mix(*[at(tone(0.2, f, f * 0.9, 'square') * env(0.2, 0.001, 0.05) * 0.2, k * 0.05) for k, f in enumerate([650, 1100, 820, 1500, 980])]), 0.3, 0.2)

def done_build():
    return mix(tone(0.25, 523) * env(0.25, 0.005, 0.12), at(tone(0.35, 784) * env(0.35, 0.005, 0.15), 0.08)) * 0.6

def done_craft():
    return reverb(mix(craft(), at(tone(0.5, 1568) * env(0.5, 0.005, 0.2) * 0.3, 0.1)), 0.5, 0.25)

def die():
    groan = filt(tone(0.6, 240, 90, 'saw', phase_noise=300), 'low', 900) * env(0.6, 0.03, 0.4) * 0.5
    fall = at(filt(noise(0.35), 'low', 500) * env(0.35, 0.002, 0.12), 0.3)
    return reverb(mix(groan, fall), 0.4, 0.15)

def die_bot():
    zaps = mix(*[at(tone(0.12, f, f * 0.4, 'square') * env(0.12, 0.001, 0.05) * 0.25, k * 0.07) for k, f in enumerate([1800, 1200, 2400, 900, 600])])
    return reverb(mix(filt(noise(0.7), 'band', 2000, 0.7) * env(0.7, 0.002, 0.3), zaps), 0.5, 0.25)

def thunder():
    d = 3.0
    r = sweep_low(noise(d), 800, 60) * env(d, 0.08, 1.4, 4)
    r *= 0.6 + 0.4 * np.abs(filt(noise(d), 'low', 6))  * 3
    return reverb(r, 1.5, 0.4)

# ---------- интерфейс ----------
def click():
    return tone(0.05, 1200, 800, 'tri') * env(0.05, 0.001, 0.015)

def place():
    return mix(tone(0.1, 520, 700, 'tri') * env(0.1, 0.002, 0.04), filt(noise(0.05), 'band', 2000, 2) * env(0.05, 0.001, 0.02) * 0.3)

def error():
    return mix(tone(0.12, 200, kind='square') * env(0.12, 0.002, 0.1), at(tone(0.16, 150, kind='square') * env(0.16, 0.002, 0.12), 0.13)) * 0.5

def ding():
    return reverb(mix(tone(0.5, 1318) * env(0.5, 0.003, 0.2), at(tone(0.6, 1760) * env(0.6, 0.003, 0.25), 0.09) * 0.8), 0.5, 0.3)

def alarm():
    seg = []
    for k in range(3):
        seg.append(at(tone(0.22, 620, kind='saw') * env(0.22, 0.01, 0.6, 1), k * 0.45))
        seg.append(at(tone(0.22, 470, kind='saw') * env(0.22, 0.01, 0.6, 1), k * 0.45 + 0.22))
    return filt(mix(*seg), 'low', 2500)

def chat():
    return tone(0.12, 1100, 1450) * env(0.12, 0.003, 0.06)

def research():
    return reverb(mix(*[at(tone(0.5, f, kind='tri') * env(0.5, 0.004, 0.2) * 0.6, k * 0.1) for k, f in enumerate([523, 659, 784, 1046])]), 0.6, 0.3)

# ---------- фон ----------
def loop_fade(x, cross=1.0):
    # бесшовная петля: конец плавно перетекает в начало
    n = int(SR * cross)
    head, tail = x[:n], x[-n:]
    w = np.linspace(0, 1, n)
    body = x[n:-n] if len(x) > 2 * n else x
    return np.concatenate([tail * (1 - w) + head * w, body])

def wind():
    d = 12
    x = sweep_low(noise(d), 600, 300) * (0.5 + 0.5 * np.abs(filt(noise(d), 'low', 0.4)) * 6)
    return loop_fade(x * 0.8, 2)

def rain():
    d = 8
    base = filt(noise(d), 'band', 3000, 0.4)
    drops = np.zeros(int(SR * d))
    for _ in range(900):
        p = rng.integers(0, len(drops) - 400)
        drops[p:p + 400] += filt(noise(400 / SR), 'band', rng.uniform(1500, 5000), 3) * env(400 / SR, 0.0005, 0.003)
    return loop_fade(base * 0.5 + drops * 0.8, 1.5)

def fire():
    d = 6
    crackle = np.zeros(int(SR * d))
    for _ in range(140):
        p = rng.integers(0, len(crackle) - 600)
        crackle[p:p + 600] += filt(noise(600 / SR), 'high', 2500) * env(600 / SR, 0.0003, 0.004) * rng.uniform(0.3, 1)
    roar = filt(noise(d), 'low', 300) * 0.4
    return loop_fade(crackle + roar, 1)

# ---------- музыка: щипковая гитара и пэды ----------
def pluck(freq, dur, bright=0.5, decay=0.996):
    n = int(SR * dur)
    N = int(SR / freq)
    burst = np.zeros(n)
    burst[:N] = filt(rng.uniform(-1, 1, N), 'low', 2000 + bright * 6000)
    a = np.zeros(N + 2); a[0] = 1; a[N] = -0.5 * decay; a[N + 1] = -0.5 * decay
    y = signal.lfilter([1], a, burst)
    return y * env(dur, 0.002, dur, 2.5)

def pad(freqs, dur):
    t = t_(dur)
    x = sum(tone(dur, f * (1 + d)) * 0.3 for f in freqs for d in (-0.003, 0, 0.004))
    x = filt(x, 'low', 1200)
    a = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.2)
    return x * a

NOTE = lambda n: 440 * 2 ** ((n - 69) / 12)

def song(chords, bpm, bars_per_chord, pattern, length_bars, guitar=1.0, pad_gain=0.35, bass=True, seed=1):
    global rng
    rng = np.random.default_rng(seed)
    beat = 60 / bpm
    bar = beat * 4
    total = bar * length_bars
    out = np.zeros(int(SR * (total + 4)))
    def put(x, t0, g=1):
        i = max(0, int(SR * t0))
        out[i:i + len(x)] += x[: len(out) - i] * g
    for b in range(length_bars):
        chord = chords[(b // bars_per_chord) % len(chords)]
        t0 = b * bar
        if b % bars_per_chord == 0:
            put(pad([NOTE(n) for n in chord[1:]], bar * bars_per_chord + 1.5), t0, pad_gain)
            if bass:
                put(pluck(NOTE(chord[0]), bar * 2, 0.2, 0.998), t0, 0.7)
        for k, idx in enumerate(pattern):
            if idx is None: continue
            if rng.random() < 0.08: continue
            n = chord[idx] + (12 if rng.random() < 0.1 else 0)
            put(pluck(NOTE(n), 2.4, 0.4 + rng.random() * 0.3), t0 + k * beat / 2 + rng.normal(0, 0.006), guitar * (0.55 + rng.random() * 0.2))
    out = reverb(out, 2.2, 0.35)
    # петля: хвост реверберации переносим в начало
    n_total = int(SR * total)
    tail = out[n_total:]
    looped = out[:n_total].copy()
    looped[: len(tail)] += tail[: n_total]
    return looped / np.max(np.abs(looped)) * 0.8

if __name__ == '__main__':
    sounds = dict(
        chop=chop, mine=mine, build=build, remove=build, craft=craft, harvest=harvest, gather=harvest, cook=cook,
        fist=punch, bite=bite, spear=lambda: swish(600, 2600, 0.18), sword=sword, relic=relic, bow=bow,
        rifle=lambda: gun(0.35, 7000, 300, 120, 0.6, 0.3), shotgun=lambda: gun(0.5, 5000, 200, 90, 0.8, 0.35),
        sniper=lambda: gun(0.25, 9000, 500, 140, 1.4, 0.45), laser=laser, claw=claw, turret=turret, cannon=lambda: boom(1.4),
        trap=trap, boom=boom, hit_blood=hit_blood, hit_oil=hit_oil, hit_wall=hit_wall, hit_cover=hit_cover,
        tree=tree, rock=rock, scrap=scrap, done_build=done_build, done_craft=done_craft, die=die, die_bot=die_bot, thunder=thunder,
        click=click, place=place, error=error, ding=ding, chat=chat, research=research,
    )
    for name, fn in sounds.items():
        save(name, fn())
    save('alarm', alarm(), 0.45)
    save('loop_wind', wind(), 0.5)
    save('loop_rain', rain(), 0.6)
    save('loop_fire', fire(), 0.6)
    # Am F C G — меню; Dm Am Bb F — в игре, спокойнее
    am, f, c, g = [45, 57, 60, 64, 69], [41, 57, 60, 65, 69], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67]
    menu = song([am, f, c, g], 76, 2, [1, 3, 2, 4, 3, 2, 4, 3], 16, seed=3)
    save('music_menu', menu, None, '128k')
    dm, bb = [50, 57, 62, 65, 69], [46, 58, 62, 65, 70]
    game = song([dm, am, bb, f], 62, 2, [1, None, 3, 2, None, 4, 3, None], 24, guitar=0.8, pad_gain=0.45, seed=9)
    save('music_game', game, None, '112k')
    print('готово:', len(sounds) + 5, 'файлов')
