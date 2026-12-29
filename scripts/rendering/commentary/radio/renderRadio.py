"""Prépare le son radio et l'enveloppe des lèvres. Dépendances d'atelier, hors du jeu."""
import argparse
import io
import json
import math
import wave
from pathlib import Path

import lameenc
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

TARGET = Path(__file__).resolve().parents[4] / "client-spectator/commentary/radio"
RATE = 22050
MOUTH_MS = 25
RANDOM = np.random.default_rng(20261228)


def fade(values, seconds):
    length = min(len(values) // 2, round(RATE * seconds))
    if length:
        ramp = np.linspace(0, 1, length)
        values[:length] *= ramp
        values[-length:] *= ramp[::-1]
    return values


def filter_band(values, low, high):
    """Filtre passe-haut et passe-bas Butterworth au format PCM."""
    for cut, highpass in ((low, True), (high, False)):
        omega = math.tau * cut / RATE
        cos = math.cos(omega)
        alpha = math.sin(omega) / math.sqrt(2)
        edge = (1 + cos) / 2 if highpass else (1 - cos) / 2
        b1 = (-2 if highpass else 2) * edge
        a0, a1, a2 = 1 + alpha, -2 * cos, 1 - alpha
        result = np.empty_like(values)
        previous_in = older_in = previous_out = older_out = 0.
        for i, current in enumerate(values):
            output = (edge * (current + older_in) + b1 * previous_in - a1 * previous_out - a2 * older_out) / a0
            result[i] = output
            older_in, previous_in = previous_in, current
            older_out, previous_out = previous_out, output
        values = result
    return values


def synthesize(model, speaker, text, delivery, bip):
    buffer = io.BytesIO()
    pace = {"calm": .98, "live": .94, "strong": .88} if bip else {"calm": 1.10, "live": 1.05, "strong": 1.03}
    with wave.open(buffer, "wb") as channel:
        model.synthesize_wav(text, channel, SynthesisConfig(
            speaker_id=speaker, length_scale=pace[delivery],
            noise_scale=(.62 if delivery == "strong" else .50) if bip else .28,
            noise_w_scale=(.67 if delivery == "strong" else .48) if bip else .21))
    buffer.seek(0)
    with wave.open(buffer, "rb") as channel:
        assert (channel.getnchannels(), channel.getframerate(), channel.getsampwidth()) == (1, RATE, 2)
        pcm = np.frombuffer(channel.readframes(channel.getnframes()), dtype="<i2").astype(float) / 32768
    audible = np.flatnonzero(np.abs(pcm) > .012)
    if audible.size:
        pcm = pcm[max(0, audible[0] - 220):min(pcm.size, audible[-1] + 550)]
    return fade(pcm, .008)


def radio(voice, bip):
    filtered = filter_band(voice, 260 if bip else 365, 4350 if bip else 3500)
    drive = 1.65 if bip else 2.3
    clipped = np.tanh(drive * filtered) / drive
    depth, carrier = (.12, 72) if bip else (.24, 53)
    modulated = clipped * (1 - depth + depth * np.cos(math.tau * carrier * np.arange(len(clipped)) / RATE))
    lag = round(RATE * (.010 if bip else .017))
    modulated[lag:] += clipped[:-lag] * (.095 if bip else .17)
    audible = modulated[np.abs(modulated) > .014]
    if audible.size:
        rms = float(np.sqrt(np.mean(audible ** 2)))
        modulated *= min(.105 / rms, .91 / float(np.max(np.abs(modulated))))
    return fade(modulated, .012)


def ping(seconds, start_hz, end_hz, level):
    t = np.arange(round(seconds * RATE)) / RATE
    phase = math.tau * (start_hz * t + (end_hz - start_hz) * t ** 2 / (2 * seconds))
    return fade(level * (np.sin(phase) + .17 * np.sin(2 * phase)) * np.exp(-13 * t), .010)


def grain(seconds, level):
    return fade(level * filter_band(RANDOM.normal(0, 1, round(seconds * RATE)), 850, 3700), .012)


def encode(pcm):
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(56)
    encoder.set_in_sample_rate(RATE)
    encoder.set_channels(1)
    encoder.set_quality(2)
    samples = np.round(pcm * 32767).astype("<i2").tobytes()
    return encoder.encode(samples) + encoder.flush()


def mouth(voice):
    width = round(MOUTH_MS * RATE / 1000)
    windows = np.pad(voice, (0, -len(voice) % width)).reshape(-1, width)
    energy = np.sqrt(np.mean(windows ** 2, axis=1))
    high = max(.035, float(np.quantile(energy, .89)))
    ramp = np.clip((energy / high - .10) / .86, 0, 1) ** .68
    return "".join(format(value, "x") for value in np.rint(15 * ramp).astype(int))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", type=Path, required=True)
    parser.add_argument("--lines", type=Path, required=True)
    args = parser.parse_args()
    bip_model = PiperVoice.load(args.models / "fr_FR-siwis-medium.onnx")
    clac_model = PiperVoice.load(args.models / "fr_FR-upmc-medium.onnx")
    pierre = clac_model.config.speaker_id_map["pierre"]
    lines = json.loads(args.lines.read_text(encoding="utf-8-sig"))
    pack, clips = bytearray(), {}
    for line in lines:
        role, text = line["role"], line["text"]
        bip = role == "direct"
        voice = synthesize(bip_model if bip else clac_model, None if bip else pierre, text, line["delivery"], bip)
        tick = ping(.094, 1260, 1520, .068) if bip else ping(.056, 810, 750, .038)
        lead = np.concatenate((tick, grain(.045, .031), np.zeros(round(RATE * .030))))
        tail = np.concatenate((grain(.060, .028), np.zeros(round(RATE * .04))))
        if line["text"] in ("Clac au micro. Signal reçu.",) or "drapeau" in text or "classement final" in text:
            tail = np.concatenate((tail, ping(.12, 640, 430, .041)))
        clip = encode(np.concatenate((lead, radio(voice, bip), tail)))
        # L'horloge de lecture commence au signal d'ouverture, avant la parole.
        clips[role + ":" + text] = [len(pack), len(clip), round(1000 * len(lead) / RATE),
                                    round(1000 * len(voice) / RATE), mouth(voice)]
        pack.extend(clip)
    TARGET.mkdir(parents=True, exist_ok=True)
    (TARGET / "cabine-radio.bin").write_bytes(pack)
    (TARGET / "cabine-radio.json").write_text(json.dumps({"frameMs": MOUTH_MS, "clips": clips},
                                                          ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(clips)} répliques, {len(pack):,} octets")


if __name__ == "__main__":
    main()
