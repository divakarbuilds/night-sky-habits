"""Compose the Night Sky Habits lo-fi loop ("Moonrise").

An original piece written in code for this app, so it carries no third-party licence.
Run:  python3 tools/compose_lofi.py   (needs numpy, scipy and ffmpeg with libmp3lame)
Out:  audio/moonrise.mp3

The file holds 1 s of the loop's end, the loop, then 1 s of its start. The app loops between
LOOP_START and LOOP_START + LOOP_LENGTH, so any encoder padding can't cause a gap or click.
"""
import os
import subprocess
import tempfile
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
BPM = 72
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 36
LOOP = BARS * BAR            # 120 s
PAD = 1.0                    # seconds of wrap-around padding at each end of the file
rng = np.random.default_rng(7)

N = int(round(LOOP * SR))
TAIL = int(8 * SR)
L = np.zeros(N + TAIL)
R = np.zeros(N + TAIL)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def add(sig, start_s, gain=1.0, pan=0.0, delay_r=0.0):
    """Mix a mono signal in at start_s. pan -1..1; delay_r adds a tiny right-side delay for width."""
    i = int(round(start_s * SR))
    lg, rg = gain * np.sqrt((1 - pan) / 2) * 1.414, gain * np.sqrt((1 + pan) / 2) * 1.414
    end = min(len(L), i + len(sig))
    L[i:end] += sig[: end - i] * lg
    j = i + int(delay_r * SR)
    end = min(len(R), j + len(sig))
    if j < len(R):
        R[j:end] += sig[: end - j] * rg


def lp(x, f, order=2):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


# ---------------- instruments ----------------
def epiano(m, dur, vel=1.0):
    """Soft electric piano: gentle FM tine, slow decay, a little tremolo."""
    f = hz(m)
    t = np.arange(int((dur + 1.2) * SR)) / SR
    idx = 1.1 * np.exp(-t * 3.5) + 0.15
    y = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    y += 0.18 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 2.5)
    env = (1 - np.exp(-t / 0.006)) * np.exp(-t / 1.9)
    env *= np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.25))
    trem = 1 + 0.07 * np.sin(2 * np.pi * 4.2 * t)
    return lp(y * env * trem * vel, 2600)


def bass(m, dur, vel=1.0):
    f = hz(m)
    t = np.arange(int((dur + 0.4) * SR)) / SR
    y = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    env = (1 - np.exp(-t / 0.012)) * np.exp(-t / 1.1)
    env *= np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.08))
    return lp(np.tanh(1.5 * y) * env * vel, 420)


def bell(m, vel=1.0):
    """Quiet music-box/flute bell for the melody."""
    f = hz(m)
    t = np.arange(int(2.6 * SR)) / SR
    y = np.sin(2 * np.pi * f * t) + 0.12 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 4)
    env = (1 - np.exp(-t / 0.02)) * np.exp(-t / 0.9)
    return lp(y * env * vel, 3200)


def kick(vel=1.0):
    t = np.arange(int(0.45 * SR)) / SR
    f = 45 + 70 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t / 0.16) * (1 - np.exp(-t / 0.002))
    return lp(y, 900) * vel


def snare(vel=1.0):
    """Brushed rim/snare: soft filtered noise with a hint of tone."""
    t = np.arange(int(0.35 * SR)) / SR
    n = bp(rng.standard_normal(len(t)), 900, 5000) * np.exp(-t / 0.09)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.4
    return lp((n * 0.5 + tone), 4200) * vel


def hat(vel=1.0, open_=False):
    t = np.arange(int((0.25 if open_ else 0.09) * SR)) / SR
    n = hp(rng.standard_normal(len(t)), 6500) * np.exp(-t / (0.08 if open_ else 0.022))
    return lp(n, 11000) * vel


# ---------------- score ----------------
# IVmaj7 - iii7 - ii9 - Imaj9 in C: warm and unresolved enough to loop forever.
CHORDS = [
    (41, [57, 60, 64, 67]),        # Fmaj7  (A C E G over F)
    (40, [55, 59, 62, 67]),        # Em7    (G B D G over E)
    (38, [53, 57, 60, 64]),        # Dm9    (F A C E over D)
    (36, [55, 59, 62, 64]),        # Cmaj9  (G B D E over C)
]
# A short pentatonic phrase per chord, as (beat offset, midi, velocity). Played in the middle section.
PHRASES = [
    [(0.5, 76, .9), (1.5, 79, .7), (2.5, 81, .8), (3.25, 79, .5)],
    [(0.5, 74, .8), (2.0, 76, .7), (3.0, 71, .6)],
    [(0.0, 72, .8), (1.0, 74, .6), (2.5, 77, .8), (3.5, 76, .5)],
    [(1.0, 74, .7), (2.0, 72, .6), (3.0, 67, .7)],
]
SWING = 0.09 * BEAT   # late off-beat 8ths


def swung(beat_pos):
    frac = beat_pos % 1
    return beat_pos * BEAT + (SWING if abs(frac - 0.5) < 1e-6 else 0)


for bar in range(BARS):
    t0 = bar * BAR
    root, notes = CHORDS[bar % 4]
    intro = bar < 4
    outro = bar >= 32
    drums = 8 <= bar < 32
    bass_on = 4 <= bar < 34
    melody = 12 <= bar < 28

    # electric piano: a slow strum on beat 1, a softer push on the "and" of 3
    for k, m in enumerate(notes):
        human = rng.uniform(-0.006, 0.006)
        add(epiano(m, BAR * 0.62, 0.20 * (1 - 0.06 * k)), t0 + k * 0.022 + human, pan=-0.15 + 0.1 * k, delay_r=0.011)
    if not intro and bar % 2 == 1:
        for k, m in enumerate(notes[1:]):
            add(epiano(m, BEAT * 1.2, 0.10), t0 + swung(2.5) + k * 0.015, pan=0.1, delay_r=0.011)

    if bass_on:
        add(bass(root, BEAT * 2.2, 0.32), t0)
        add(bass(root + (7 if bar % 4 != 3 else 12), BEAT * 1.1, 0.22), t0 + swung(2.5))

    if drums:
        add(kick(0.55), t0)
        add(kick(0.32), t0 + swung(1.5))
        if bar % 2 == 0:
            add(kick(0.42), t0 + 2 * BEAT)
        for b in (1, 3):
            add(snare(0.26 * rng.uniform(0.9, 1.05)), t0 + b * BEAT + rng.uniform(0, 0.01), pan=0.05)
        for e in range(8):
            pos = e / 2
            v = (0.09 if e % 2 == 0 else 0.055) * rng.uniform(0.75, 1.1)
            add(hat(v, open_=(e == 7 and bar % 4 == 3)), t0 + swung(pos), pan=0.3)
    elif 4 <= bar < 8 or bar in (32, 33):
        # a gentle shaker of hats before the beat arrives and as it leaves
        for e in range(8):
            add(hat(0.035 * rng.uniform(0.7, 1.1)), t0 + swung(e / 2), pan=0.3)

    if melody:
        for beat, m, v in PHRASES[bar % 4]:
            if bar >= 20 and bar % 4 == 1 and beat > 2:
                continue   # leave some air in the second half
            when = t0 + swung(beat)
            add(bell(m, 0.13 * v), when, pan=-0.25)
            for d, g, p in ((0.75, 0.32, 0.35), (1.5, 0.14, -0.35)):   # dotted-8th echoes
                add(bell(m, 0.13 * v * g), when + d * BEAT, pan=p)

# vinyl: soft hiss and sparse crackle across the whole loop
hiss = lp(hp(rng.standard_normal(N + TAIL), 900), 5000) * 0.0045
L += hiss
R += np.roll(hiss, 1234)
for _ in range(int(LOOP * 5)):
    i = rng.integers(0, N)
    c = bp(np.r_[rng.uniform(-1, 1, 6), np.zeros(200)], 1200, 7000) * rng.uniform(0.01, 0.04)
    (L if rng.random() < 0.5 else R)[i:i + len(c)] += c

# wrap the tail round to the start so the loop is seamless
for ch in (L, R):
    ch[:TAIL] += ch[N:N + TAIL]
loop = np.stack([L[:N], R[:N]])

# master: warm tape-ish tone. Filter a 3x tiling and keep the middle copy, so the
# filters see the loop as endless and leave no edge at the seam.
tile = np.concatenate([loop, loop, loop], axis=1)
tile = np.stack([lp(hp(ch, 35), 5400) for ch in tile])
loop = tile[:, N:2 * N]
loop = np.tanh(1.3 * loop) / np.tanh(1.3)
loop *= 0.5 / np.max(np.abs(loop))   # peak about -6 dBFS: soft by design

pad = int(PAD * SR)
out = np.concatenate([loop[:, -pad:], loop, loop[:, :pad]], axis=1)
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2').T.copy()

root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(root_dir, 'audio'), exist_ok=True)
dst = os.path.join(root_dir, 'audio', 'moonrise.mp3')
with tempfile.TemporaryDirectory() as tmp:
    wav = os.path.join(tmp, 'moonrise.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '96k',
                    '-metadata', 'title=Moonrise', '-metadata', 'artist=Night Sky Habits',
                    '-metadata', 'comment=Original loop composed for Night Sky Habits. CC0.', dst], check=True)
print(f'wrote {dst}: loop {LOOP:.4f} s, file {out.shape[1] / SR:.3f} s, loop starts at {PAD} s')
