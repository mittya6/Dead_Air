#!/usr/bin/env python3
"""デッドエア BGM 生成スクリプト。

オリジナル作曲（ジャズ・ピアノトリオ風）を MIDI として書き出し、
FluidSynth + FluidR3 GM サウンドフォントでレンダリングして
assets/bgm/ に ogg / mp3 のループ音源を作る。外部素材は使わない。

使い方: python3 tools/make_bgm.py
必要: fluidsynth, ffmpeg, /usr/share/sounds/sf2/FluidR3_GM.sf2, numpy
"""
import math
import os
import random
import struct
import subprocess
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "bgm")
TMP = "/tmp/dead-air-bgm"
SF2 = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
PPQ = 480  # ticks per quarter note
SR = 44100

# コード定義: 名前 -> (ベースのルートMIDI, ルートレス・ヴォイシング, ウォーキング用コードトーン)
CHORDS = {
    "Dm9":    (38, [53, 57, 60, 64], [50, 53, 57, 60, 64]),
    "G13":    (43, [53, 59, 64, 69], [43, 47, 53, 59, 64]),
    "Cmaj9":  (36, [52, 55, 59, 62], [48, 52, 55, 59, 62]),
    "A7":     (33, [49, 55, 61, 64], [45, 49, 52, 55, 61]),
    "A7s5":   (33, [49, 55, 58, 64], [45, 49, 53, 55, 58]),
    "Fmaj9":  (41, [52, 57, 60, 67], [41, 45, 52, 57, 60]),
    "Eo7":    (40, [50, 55, 58, 62], [40, 46, 50, 55, 58]),
    "Bbmaj9": (46, [53, 57, 60, 65], [46, 50, 53, 57, 60]),
    "Gm9":    (43, [53, 58, 62, 65], [43, 46, 50, 53, 58]),
    "Em9":    (40, [55, 59, 62, 66], [40, 47, 50, 55, 59]),
    "Am9":    (45, [55, 59, 60, 64], [45, 48, 52, 55, 59]),
    "C13":    (36, [52, 58, 64, 69], [48, 52, 55, 58, 64]),
    "B7":     (35, [51, 57, 63, 66], [47, 51, 54, 57, 63]),
    "Fso7":   (42, [52, 57, 60, 64], [42, 48, 52, 57, 60]),
}

# メロディ: (小節index, 拍, MIDIノート, 長さ拍, ベロシティ)
TITLE_MELODY = [
    (0, 0.0, 69, 2.2, 62), (0, 2.5, 65, 1.2, 54),
    (1, 0.0, 74, 1.6, 60), (1, 2.0, 72, 1.8, 56),
    (2, 0.0, 70, 2.0, 58), (2, 2.5, 69, 1.0, 52),
    (3, 1.0, 73, 1.4, 60), (3, 3.0, 70, 0.9, 54),
    (4, 0.0, 69, 1.6, 60), (4, 2.0, 65, 1.0, 54), (4, 3.0, 64, 0.9, 52),
    (5, 0.0, 67, 1.4, 56), (5, 1.5, 69, 1.2, 58), (5, 3.0, 72, 0.9, 56),
    (6, 0.0, 70, 1.8, 58), (6, 2.5, 69, 1.2, 54),
    (7, 0.0, 65, 2.6, 58), (7, 3.0, 64, 0.9, 50),
]
INV_MELODY = [
    (0, 0.5, 69, 0.7, 58), (0, 1.5, 65, 0.7, 54), (0, 2.5, 64, 1.2, 56),
    (1, 1.0, 71, 0.8, 58), (1, 2.5, 69, 0.7, 54), (1, 3.5, 67, 0.5, 52),
    (2, 0.0, 71, 1.4, 58), (2, 2.5, 74, 0.9, 56),
    (3, 1.5, 73, 0.7, 58), (3, 2.5, 70, 0.7, 54), (3, 3.5, 69, 0.5, 52),
    (4, 0.5, 72, 0.7, 58), (4, 1.5, 69, 0.7, 54), (4, 3.0, 65, 0.9, 54),
    (5, 1.0, 71, 0.8, 56), (5, 2.0, 69, 0.6, 52), (5, 3.5, 64, 0.5, 50),
    (6, 0.0, 67, 1.2, 56), (6, 2.5, 71, 0.9, 56),
    (7, 1.5, 73, 0.7, 58), (7, 3.0, 76, 0.9, 58),
    (8, 0.5, 72, 0.7, 58), (8, 1.5, 69, 0.7, 54), (8, 2.5, 67, 1.2, 54),
    (9, 1.0, 70, 0.8, 56), (9, 3.0, 69, 0.9, 54),
    (10, 1.5, 73, 0.7, 58), (10, 2.5, 70, 0.7, 54), (10, 3.5, 69, 0.5, 52),
    (11, 0.0, 69, 1.6, 58), (11, 2.5, 65, 0.9, 54),
    (12, 0.5, 74, 0.7, 58), (12, 2.0, 72, 0.9, 56), (12, 3.5, 70, 0.5, 52),
    (13, 1.0, 70, 0.8, 56), (13, 2.5, 74, 0.9, 56),
    (14, 1.5, 73, 0.7, 58), (14, 3.0, 70, 0.9, 54),
    (15, 0.0, 69, 1.8, 58), (15, 2.5, 64, 1.2, 52),
]
END_MELODY = [
    (0, 0.0, 69, 2.0, 58), (0, 2.5, 67, 1.2, 52),
    (1, 0.0, 71, 1.8, 56), (1, 2.5, 69, 1.2, 52),
    (2, 0.0, 72, 2.0, 58), (2, 3.0, 69, 0.9, 52),
    (3, 0.0, 71, 1.6, 56), (3, 2.0, 74, 1.8, 56),
    (4, 0.0, 72, 2.0, 58), (4, 2.5, 70, 1.2, 52),
    (5, 0.0, 72, 1.8, 56), (5, 2.5, 71, 1.2, 52),
    (6, 0.0, 70, 1.6, 56), (6, 2.0, 69, 1.8, 54),
    (7, 0.0, 65, 3.2, 58),
]

TRACKS = {
    "title": dict(
        bpm=66, style="ballad", melody=TITLE_MELODY, gain=0.85,
        prog=["Dm9", "Bbmaj9", "Gm9", "A7s5", "Dm9", "Fmaj9", "Eo7", "Dm9"],
    ),
    "investigation": dict(
        bpm=104, style="swing", melody=INV_MELODY, gain=0.8,
        prog=["Dm9", "G13", "Cmaj9", "A7", "Dm9", "G13", "Cmaj9", "A7",
              "Fmaj9", "Eo7", "A7", "Dm9", "Bbmaj9", "Gm9", "A7", "Dm9"],
    ),
    "ending": dict(
        bpm=76, style="warm", melody=END_MELODY, gain=0.85,
        prog=["Fmaj9", "Em9", "Dm9", "Cmaj9", "Bbmaj9", "Am9", "Gm9", "Fmaj9"],
    ),
}


def swing(beat, amount=0.16):
    """8分裏拍を遅らせる。"""
    frac = beat - math.floor(beat)
    if abs(frac - 0.5) < 1e-6:
        return beat + amount
    return beat


class Song:
    def __init__(self, bpm, seed):
        self.bpm = bpm
        self.events = []  # (tick, bytes)
        self.rng = random.Random(seed)

    def tick(self, beat):
        return int(round(beat * PPQ))

    def note(self, ch, beat, dur, pitch, vel, humanize=0.006):
        b = beat + self.rng.uniform(-humanize, humanize)
        v = max(1, min(127, int(vel + self.rng.uniform(-4, 4))))
        self.events.append((self.tick(b), bytes([0x90 | ch, pitch, v])))
        self.events.append((self.tick(b + dur), bytes([0x80 | ch, pitch, 0])))

    def program(self, ch, prog):
        self.events.append((0, bytes([0xC0 | ch, prog])))

    def cc(self, ch, num, val):
        self.events.append((0, bytes([0xB0 | ch, num, val])))


def build(spec, seed):
    song = Song(spec["bpm"], seed)
    prog = spec["prog"]
    style = spec["style"]
    # ch0 ピアノ / ch1 ウッドベース / ch2 ヴィブラフォン or エレピ / ch9 ドラム
    song.program(0, 0)
    song.program(1, 32)
    song.program(2, 4 if style == "warm" else 11)
    for ch, vol, pan in [(0, 96, 58), (1, 104, 64), (2, 70, 76), (9, 78, 64)]:
        song.cc(ch, 7, vol)
        song.cc(ch, 10, pan)
        song.cc(ch, 91, 42 if style != "swing" else 26)  # リバーブ

    for bar, name in enumerate(prog):
        root, voicing, tones = CHORDS[name]
        base = bar * 4.0
        nxt_root = CHORDS[prog[(bar + 1) % len(prog)]][0]

        if style == "swing":
            # ウォーキングベース: ルート→コードトーン→5度→次ルートへのアプローチ
            approach = nxt_root + (1 if nxt_root > root else -1)
            if abs(approach - root) > 12:
                approach = nxt_root - 1
            walk = [root, tones[2] - 12, root + 7, approach]
            for i, p in enumerate(walk):
                song.note(1, base + i, 0.92, p, 78 if i == 0 else 68)
            # ピアノ・コンピング（シンコペーション）
            comp_beats = [(0.5, 46), (2.5, 42)] if bar % 2 == 0 else [(1.5, 44), (3.5, 40)]
            for beat, vel in comp_beats:
                for p in voicing:
                    song.note(0, base + swing(beat), 0.55, p, vel)
            # ライド: ding ding-a-ding / ハイハット 2・4拍
            for beat, vel in [(0, 52), (1, 44), (1.5, 34), (2, 50), (3, 44), (3.5, 34)]:
                song.note(9, base + swing(beat), 0.3, 51, vel, humanize=0.003)
            for beat in (1, 3):
                song.note(9, base + beat, 0.2, 44, 46, humanize=0.003)
            if bar % 4 == 3:  # 4小節ごとにブラシのフィル
                for i, beat in enumerate([3.0, 3.5]):
                    song.note(9, base + swing(beat), 0.25, 38, 30 + i * 10, humanize=0.003)
        else:
            # バラード／ウォーム: ベースは2分音符、ピアノは分散和音、ブラシは2・4拍
            song.note(1, base, 1.9, root, 74)
            song.note(1, base + 2, 1.9, root + 7, 64)
            arp = voicing + [voicing[-1] + 5]
            for i, p in enumerate(arp):
                song.note(0, base + i * 0.5, 1.8, p, 40 + (6 if i == 0 else 0))
            if style == "warm":
                for p in voicing:
                    song.note(2, base + 2.0, 1.9, p + 12, 30)
            for beat in (1, 3):
                song.note(9, base + beat, 0.4, 38, 26, humanize=0.004)
                song.note(9, base + beat + 0.5, 0.3, 51, 20, humanize=0.004)

    # メロディ（ピアノ）＋薄いヴィブラフォンの重ね（バラード系のみ）
    for bar, beat, pitch, dur, vel in spec["melody"]:
        b = bar * 4.0 + (swing(beat) if style == "swing" else beat)
        song.note(0, b, dur, pitch, vel)
        if style == "ballad":
            song.note(2, b, dur, pitch + 12, 26)
    return song


def vlq(n):
    out = [n & 0x7F]
    n >>= 7
    while n:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    return bytes(reversed(out))


def write_midi(song, bars, path):
    # ループ末尾の残響を拾うため、終端マーカーを2小節先に置く
    end_tick = song.tick(bars * 4 + 8)
    events = sorted(song.events, key=lambda e: e[0])
    track = bytearray()
    tempo = int(60_000_000 / song.bpm)
    track += vlq(0) + b"\xff\x51\x03" + tempo.to_bytes(3, "big")
    last = 0
    for tick, data in events:
        track += vlq(max(0, tick - last)) + data
        last = tick
    track += vlq(max(0, end_tick - last)) + b"\xff\x2f\x00"
    with open(path, "wb") as f:
        f.write(b"MThd" + struct.pack(">IHHH", 6, 0, 1, PPQ))
        f.write(b"MTrk" + struct.pack(">I", len(track)) + track)


def read_wav(path):
    import wave
    with wave.open(path, "rb") as w:
        n, ch, sw = w.getnframes(), w.getnchannels(), w.getsampwidth()
        raw = w.readframes(n)
    assert sw == 2
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    return data.reshape(-1, ch)


def write_wav(path, data):
    import wave
    clipped = np.clip(data, -1.0, 1.0)
    with wave.open(path, "wb") as w:
        w.setnchannels(data.shape[1])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((clipped * 32767).astype(np.int16).tobytes())


def render(name, spec, seed):
    bars = len(spec["prog"])
    loop_sec = bars * 4 * 60.0 / spec["bpm"]
    song = build(spec, seed)
    midi = os.path.join(TMP, name + ".mid")
    wav = os.path.join(TMP, name + ".wav")
    write_midi(song, bars, midi)
    subprocess.run(
        ["fluidsynth", "-ni", "-q", "-g", "0.55", "-r", str(SR),
         "-F", wav, SF2, midi],
        check=True)
    data = read_wav(wav)
    loop_len = int(round(loop_sec * SR))
    body = data[:loop_len].copy()
    tail = data[loop_len:loop_len + int(2.5 * SR)]
    # 残響の尾を冒頭へ畳み込んでシームレスループにする
    body[:len(tail)] += tail
    # ピーク正規化（テキスト読みを邪魔しない控えめな音量）
    peak = np.max(np.abs(body))
    body *= (0.62 * spec["gain"]) / peak
    # 冒頭・末尾の数msだけゼロクロス寄せ（クリック防止。畳み込み済みなので最小限）
    fade = int(0.004 * SR)
    body[:fade] *= np.linspace(0, 1, fade)[:, None]
    body[-fade:] *= np.linspace(1, 0, fade)[:, None]
    loop_wav = os.path.join(TMP, name + "-loop.wav")
    write_wav(loop_wav, body)
    for ext, args in [("ogg", ["-c:a", "libvorbis", "-q:a", "5"]),
                      ("mp3", ["-c:a", "libmp3lame", "-b:a", "128k"])]:
        out = os.path.join(OUT_DIR, f"{name}.{ext}")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", loop_wav,
                        *args, out], check=True)
        print(f"{name}.{ext}: {loop_sec:.1f}s loop, "
              f"{os.path.getsize(out) // 1024} KB")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(TMP, exist_ok=True)
    if not os.path.exists(SF2):
        sys.exit(f"soundfont not found: {SF2}")
    for i, (name, spec) in enumerate(TRACKS.items()):
        render(name, spec, seed=247 + i)


if __name__ == "__main__":
    main()
