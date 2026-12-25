#!/usr/bin/env python3
"""Build a 1:59 mono dialogue mix from current retakes plus original takes.
Cues follow their authored scene windows; only the opening narration/father overlap is intentional and ducked.
Requires ffmpeg (or imageio-ffmpeg available in the Python environment).
"""
from __future__ import annotations

import argparse
import array
import json
import math
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

RATE = 48_000
FPS = 30
SAMPLES_PER_FRAME = RATE // FPS
DURATION = 119
GAP = 0.10
ACTIVITY_THRESHOLD = 120
LEAD_PAD = 0.05
TAIL_PAD = 0.10


def seconds(tc: str) -> float:
    minutes, seconds_part = tc.split(":")
    return int(minutes) * 60 + float(seconds_part)


def load_and_trim(path: Path) -> tuple[bytes, float, float, float]:
    with wave.open(str(path), "rb") as wav:
        expected = (RATE, 1, 2)
        actual = (wav.getframerate(), wav.getnchannels(), wav.getsampwidth())
        if actual != expected:
            raise ValueError(f"{path}: expected 48kHz mono PCM16, got {actual}")
        frames = wav.getnframes()
        raw = wav.readframes(frames)
    samples = array.array("h")
    samples.frombytes(raw)
    little_endian_host = struct.pack("=H", 1) == struct.pack("<H", 1)
    if not little_endian_host:
        samples.byteswap()
    first = next((i for i, sample in enumerate(samples) if abs(sample) >= ACTIVITY_THRESHOLD), 0)
    last = next((i for i in range(len(samples) - 1, -1, -1) if abs(samples[i]) >= ACTIVITY_THRESHOLD), len(samples) - 1)
    start = max(0, first - round(LEAD_PAD * RATE))
    end = min(len(samples), last + 1 + round(TAIL_PAD * RATE))
    cropped = samples[start:end]
    if not little_endian_host:
        cropped.byteswap()
    return cropped.tobytes(), start / RATE, (frames - end) / RATE, (end - start) / RATE


def get_ffmpeg() -> str:
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg  # type: ignore
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError("Install ffmpeg or imageio-ffmpeg to time-adjust cue groups") from exc


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--language", choices=("hi", "en"), default="hi")
    parser.add_argument("--through-cue", default="D40", help="For Hindi, use Hinglish v2 through this cue; English uses available ending-narration retakes")
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[1]
    voice_dir = project / "voice"
    manifest_path = voice_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    if args.language == "hi":
        retakes = manifest["retakes"]["hinglish_v2"]["cues"]
    else:
        recast = manifest["retakes"].get("english_us_recast", {})
        if recast.get("status", "").startswith("complete") and len(recast.get("cues", {})) == 40:
            retakes = recast["cues"]
        else:
            raise SystemExit("English US recast is not complete yet; keeping the current English mix unchanged.")
    latest = int(args.through_cue[1:])
    work = Path(tempfile.mkdtemp(prefix="ep05-voice-sync-"))
    ffmpeg = get_ffmpeg()

    inputs: dict[str, dict] = {}
    groups: dict[str, list[str]] = {}
    for cue_id, cue in manifest["cues"].items():
        use_retake = cue_id in retakes and (args.language == "en" or int(cue_id[1:]) <= latest)
        if use_retake:
            relative = retakes[cue_id]["file"]
            window = retakes[cue_id].get("scene_window", cue["scene_window"])
        else:
            relative = cue["takes"][args.language]["file"]
            window = cue["scene_window"]
        pcm, lead, tail, duration = load_and_trim(voice_dir / relative)
        inputs[cue_id] = {"path": relative, "pcm": pcm, "lead": lead, "tail": tail, "duration": duration}
        groups.setdefault(window, []).append(cue_id)

    events: list[dict] = []
    # The opening has been trimmed at the sentence break: let the narrator finish before Dad speaks.
    opening = groups.pop("0:00–0:07")
    for cue_id in ("D01", "D02"):
        source = inputs[cue_id]
        target = 3.2 if cue_id == "D01" else 2.0
        factor = max(1.0, source["duration"] / target)
        events.append({"cue_id": cue_id, "start": 0.0 if cue_id == "D01" else 3.3, "speed": factor, **source})

    for window, cue_ids in groups.items():
        cue_ids.sort(key=lambda cue: int(cue[1:]))
        start, end = (seconds(part.strip()) for part in window.split("–"))
        gaps = GAP * (len(cue_ids) - 1)
        total = sum(inputs[cue_id]["duration"] for cue_id in cue_ids)
        factor = max(1.0, total / max(0.01, (end - start) - gaps))
        # Small headroom avoids rounding the final take a frame past the cut.
        if factor > 1.001:
            factor *= 1.01
        cursor = start
        for cue_id in cue_ids:
            events.append({"cue_id": cue_id, "start": cursor, "speed": factor, **inputs[cue_id]})
            cursor += inputs[cue_id]["duration"] / factor + GAP

    events.sort(key=lambda event: (event["start"], int(event["cue_id"][1:])))
    previous_end = None
    for event in events:
        if event["speed"] > 1.001:
            input_path = work / f"{event['cue_id']}_in.wav"
            output_path = work / f"{event['cue_id']}_out.wav"
            with wave.open(str(input_path), "wb") as wav:
                wav.setnchannels(1)
                wav.setsampwidth(2)
                wav.setframerate(RATE)
                wav.writeframes(event["pcm"])
            subprocess.run(
                [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(input_path),
                 "-af", f"atempo={event['speed']:.6f}", "-ac", "1", "-ar", str(RATE),
                 "-c:a", "pcm_s16le", str(output_path)],
                check=True,
            )
            with wave.open(str(output_path), "rb") as wav:
                event["pcm"] = wav.readframes(wav.getnframes())
        event["duration_after_adjustment"] = len(event["pcm"]) / 2 / RATE
        earliest_frame = round(event["start"] * FPS)
        if previous_end is not None:
            earliest_frame = max(earliest_frame, math.ceil(previous_end * FPS - 1e-9))
        event["start_frame"] = earliest_frame
        event["start"] = event["start_frame"] / FPS
        event["end"] = event["start"] + event["duration_after_adjustment"]
        previous_end = max(previous_end or 0, event["end"])
        event["speed"] = round(event["speed"], 4)

    mix = array.array("i", [0]) * (DURATION * RATE)
    for event in events:
        if event["end"] > DURATION:
            raise ValueError(f"{event['cue_id']} ends beyond the 119-second picture: {event['end']:.3f}s")
        samples = array.array("h")
        samples.frombytes(event["pcm"])
        if struct.pack("=H", 1) != struct.pack("<H", 1):
            samples.byteswap()
        offset = event["start_frame"] * SAMPLES_PER_FRAME
        base_gain = 0.78 if event["cue_id"] == "D01" else (0.98 if event["cue_id"] == "D02" else 0.90)
        for i, sample in enumerate(samples):
            mix[offset + i] += int(sample * base_gain)

    peak = max(abs(sample) for sample in mix)
    target_peak = round(32767 * (10 ** (-1 / 20)))
    scale = min(2.0, target_peak / peak) if peak else 1.0
    output = array.array("h", (max(-32768, min(32767, round(sample * scale))) for sample in mix))
    if struct.pack("=H", 1) != struct.pack("<H", 1):
        output.byteswap()

    output_dir = project / "public" / "voice-sync"
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / f"{args.language}_dialogue_sync.wav"
    backup_path = output_dir / f"{args.language}_dialogue_sync_v1.wav"
    if output_path.exists() and not backup_path.exists():
        shutil.copy2(output_path, backup_path)
    with wave.open(str(output_path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(RATE)
        wav.writeframes(output.tobytes())

    timing_adjustments = []
    for event in events:
        sync_data = {
            "start_seconds": round(event["start"], 4),
            "start_frame": event["start_frame"],
            "duration_seconds": round(event["duration_after_adjustment"], 4),
            "end_seconds": round(event["end"], 4),
            "speed_factor": event["speed"],
            "trimmed_leading_silence_seconds": round(event["lead"], 4),
            "trimmed_trailing_silence_seconds": round(event["tail"], 4),
        }
        if event["cue_id"] in retakes:
            retakes[event["cue_id"]]["sync"] = sync_data
        else:
            manifest["cues"][event["cue_id"]]["takes"][args.language]["sync"] = sync_data
        if event["speed"] > 1.10:
            timing_adjustments.append({"cue_id": event["cue_id"], "speed_factor": event["speed"]})

    for cue in manifest["cues"].values():
        cue.pop("_sync_input", None)
    manifest["synchronization"]["mixdowns"][args.language] = f"public/voice-sync/{args.language}_dialogue_sync.wav"
    manifest["synchronization"][f"timing_adjustments_{args.language}"] = timing_adjustments
    en_recast = manifest["retakes"].get("english_us_recast", {})
    en_ready = en_recast.get("status", "").startswith("complete") and len(en_recast.get("cues", {})) == 40
    if en_ready:
        manifest["synchronization"]["status"] = "complete: separate 119-second HI and General American EN mixes; scene-window sync"
        manifest["retake_status"] = "Hinglish v2 D01–D40 synced; English US recast D01–D40 synced."
        manifest["status"] = "complete: separate 119-second Hindi/Hinglish and General American English mixes"
    else:
        generated = len(en_recast.get("cues", {}))
        manifest["synchronization"]["status"] = f"HI mix complete; English US recast in progress ({generated}/40); EN mix not rebuilt yet"
        manifest["retake_status"] = f"Hinglish v2 D01–D40 synced. English US recast D01–D{generated:02} generated; remaining cues pending."
        manifest["status"] = "Hindi/Hinglish mix complete; English US recast in progress."
    manifest["synchronization"]["policy"] = (
        "Use authored shot windows; cues within each window are sequential. The opening exposition was trimmed at its "
        "sentence break and its stakes line moved to D03 so Dad's line has clear space. Silence around visual reveals "
        "and action beats is retained where it serves the picture."
    )
    manifest["synchronization"]["warning"] = (
        "Dry dialogue only; no music, SFX, ambience, reverb, or Foley. Scene-window sync is approximate, "
        "not word-level lip-sync. Reviewed pauses at scene transitions/action beats are intentional."
    )
    manifest["sync_note"] = (
        "Dry 119-second mixes follow approximate shot windows. Opening narration now finishes before Dad's line; "
        "the empty opening gap was removed by moving the stakes sentence into D03."
    )
    manifest["synchronization"]["silence_review"] = {
        "decision": "Keep narrative pauses only when the animation has a deliberate action or reveal beat; do not add filler dialogue.",
        "preserved_ranges_seconds": [[12.8, 15.0], [46.3, 50.0], [53.9, 59.0], [64.9, 68.0], [107.1, 109.0]],
        "reason": "These spans cover scene changes, the silhouette reveal, the rescue aftermath, the door/tap setup, and Leo's reaction after seeing the children alive.",
        "corrected_range_seconds": [69.0, 77.0],
        "correction": "Moved D27–D29 into the mask-off, pendant, pointing, and recognition shots instead of leaving the reveal beat silent."
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    print(f"Wrote {output_path} (119 s, mono PCM16/48 kHz); adjustments: {timing_adjustments}")


if __name__ == "__main__":
    main()
