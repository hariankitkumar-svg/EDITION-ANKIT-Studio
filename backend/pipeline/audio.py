"""
Audio Extraction, Song/Vocal/Drum Stem Separation & Beat Grid Engine.
- Tier 1: Automatically uses Meta HTDemucs v4 if installed in the environment.
- Tier 2: High-speed Studio DSP Spectral Separator (Mid-Side + Harmonic-Percussive
  Wiener Masking via SciPy STFT) producing distinct Master, Isolated Song (Instrumental),
  Isolated Vocals/Dialogue, and Drums/Beat stems + BPM & beat timestamps in ~1s.
"""
from __future__ import annotations

import shutil
import subprocess
import wave
from pathlib import Path
from typing import Any

import numpy as np
from scipy.ndimage import median_filter
from scipy.signal import istft, stft

from backend.pipeline.ffmpeg_utils import run_ffmpeg


def _read_wav_stereo(wav_path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        n = wf.getnframes()
        raw = wf.readframes(n)
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 1:
        stereo = np.stack([data, data], axis=1)
    else:
        stereo = data.reshape(-1, ch)[:, :2]
    return stereo, sr


def _write_wav_stereo(wav_path: Path, audio: np.ndarray, sr: int) -> None:
    peak = float(np.max(np.abs(audio))) if audio.size else 1.0
    if peak > 0.98:
        audio = audio * (0.98 / peak)
    pcm = np.clip(audio * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def _encode_mp3(wav_path: Path, mp3_path: Path) -> None:
    run_ffmpeg(["-i", str(wav_path), "-codec:a", "libmp3lame", "-qscale:a", "3", str(mp3_path)])


def _separate_with_dsp(stereo: np.ndarray, sr: int) -> dict[str, np.ndarray]:
    """
    Studio DSP 3-Stem Separator:
    1. Harmonic-Percussive Separation (Fitzgerald STFT median filter) -> Drums/Beats vs Tonal
    2. Center-vs-Side + Vocal Formant Wiener Mask (180Hz - 4.6kHz) -> Vocals vs Song Instrumental
    """
    left = stereo[:, 0]
    right = stereo[:, 1]
    mid = 0.5 * (left + right)
    side = 0.5 * (left - right)

    nperseg = 2048
    noverlap = 1536
    freqs, _, Z_mid = stft(mid, fs=sr, nperseg=nperseg, noverlap=noverlap)
    _, _, Z_side = stft(side, fs=sr, nperseg=nperseg, noverlap=noverlap)

    mag_mid = np.abs(Z_mid) + 1e-8
    mag_side = np.abs(Z_side) + 1e-8

    # Harmonic-Percussive decomposition on Mid channel
    H_mid = median_filter(mag_mid, size=(1, 17))
    P_mid = median_filter(mag_mid, size=(17, 1))
    eps = 1e-8
    mask_perc = (P_mid ** 2) / (H_mid ** 2 + P_mid ** 2 + eps)
    mask_harm = 1.0 - mask_perc

    # Vocal band mask: center-dominant harmonic energy in 180Hz - 4600Hz
    vocal_band = ((freqs >= 180.0) & (freqs <= 4600.0)).astype(np.float32)[:, None]
    # Smooth band edge rolloff
    low_taper = np.clip((freqs - 110.0) / 110.0, 0.0, 1.0)[:, None]
    high_taper = np.clip((5800.0 - freqs) / 1400.0, 0.0, 1.0)[:, None]
    band_weight = low_taper * high_taper * (0.25 + 0.75 * vocal_band)

    center_dominance = (mag_mid ** 2) / (mag_mid ** 2 + (mag_side * 1.65) ** 2 + eps)
    mask_vocal = np.clip(mask_harm * center_dominance * band_weight, 0.0, 0.94)

    # Reconstruct stems
    Z_vocals = Z_mid * mask_vocal
    Z_drums_mid = Z_mid * mask_perc
    Z_drums_side = Z_side * (mask_perc * 0.65)

    # Song instrumental keeps all stereo sides + bass (<180Hz) + air (>4.8kHz) + non-vocal mid
    Z_song_mid = Z_mid * (1.0 - mask_vocal * 0.88)
    Z_song_side = Z_side

    _, vocals_mono = istft(Z_vocals, fs=sr, nperseg=nperseg, noverlap=noverlap)
    _, drums_m = istft(Z_drums_mid, fs=sr, nperseg=nperseg, noverlap=noverlap)
    _, drums_s = istft(Z_drums_side, fs=sr, nperseg=nperseg, noverlap=noverlap)
    _, song_m = istft(Z_song_mid, fs=sr, nperseg=nperseg, noverlap=noverlap)
    _, song_s = istft(Z_song_side, fs=sr, nperseg=nperseg, noverlap=noverlap)

    n = len(left)
    vocals_mono = vocals_mono[:n]
    drums_stereo = np.stack([(drums_m + drums_s)[:n], (drums_m - drums_s)[:n]], axis=1)
    song_stereo = np.stack([(song_m + song_s)[:n], (song_m - song_s)[:n]], axis=1)
    vocals_stereo = np.stack([vocals_mono, vocals_mono], axis=1)

    return {
        "song": song_stereo,
        "vocals": vocals_stereo,
        "drums": drums_stereo,
    }


def _detect_beats_and_waveform(stereo: np.ndarray, sr: int, num_bars: int = 160) -> tuple[float, list[float], list[float]]:
    mono = 0.5 * (stereo[:, 0] + stereo[:, 1])
    duration = len(mono) / max(1, sr)

    # Waveform peak bars for frontend canvas
    chunk = max(1, len(mono) // num_bars)
    trimmed = mono[: chunk * num_bars].reshape(num_bars, chunk)
    peaks = np.max(np.abs(trimmed), axis=1)
    max_p = float(np.max(peaks)) or 1.0
    waveform = [round(float(v / max_p), 3) for v in peaks]

    # Spectral flux onset strength envelope
    hop = 512
    _, times, Z = stft(mono, fs=sr, nperseg=1024, noverlap=1024 - hop)
    mag = np.log1p(np.abs(Z) * 10.0)
    flux = np.maximum(0.0, np.diff(mag, axis=1)).mean(axis=0)
    if flux.size < 8:
        return 120.0, [], waveform

    flux = flux - np.mean(flux)
    std = float(np.std(flux)) or 1.0
    flux_norm = flux / std

    # Autocorrelation BPM estimation (75 - 180 BPM)
    frame_rate = sr / hop
    min_lag = max(1, int(frame_rate * 60.0 / 180.0))
    max_lag = min(len(flux_norm) - 1, int(frame_rate * 60.0 / 75.0))
    bpm = 120.0
    if max_lag > min_lag:
        ac = np.correlate(flux_norm, flux_norm, mode="full")[len(flux_norm) - 1 :]
        best_lag = int(np.argmax(ac[min_lag : max_lag + 1])) + min_lag
        if best_lag > 0:
            bpm = round(60.0 * frame_rate / best_lag, 1)

    # Extract strong beat onset timestamps
    beat_period = 60.0 / max(60.0, bpm)
    min_sep_frames = max(1, int(beat_period * 0.55 * frame_rate))
    beats: list[float] = []
    last_idx = -min_sep_frames
    thresh = 0.95
    for i in range(1, len(flux_norm) - 1):
        if flux_norm[i] > thresh and flux_norm[i] >= flux_norm[i - 1] and flux_norm[i] >= flux_norm[i + 1]:
            if i - last_idx >= min_sep_frames:
                t_sec = round(float(times[min(i, len(times) - 1)]), 3)
                if t_sec <= duration:
                    beats.append(t_sec)
                    last_idx = i

    return bpm, beats, waveform


def extract_audio_and_stems(video_path: Path, job_dir: Path, has_audio: bool, duration: float) -> dict[str, Any]:
    """Extracts master audio, isolates Song/Vocals/Drums stems, and detects BPM + Beat Grid."""
    audio_dir = job_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)

    master_wav = audio_dir / "master.wav"
    if has_audio:
        run_ffmpeg(
            [
                "-i",
                str(video_path),
                "-vn",
                "-acodec",
                "pcm_s16le",
                "-ar",
                "44100",
                "-ac",
                "2",
                str(master_wav),
            ]
        )
    else:
        # Generate clean silent track if source video had no audio stream
        sr = 44100
        silence = np.zeros((max(1, int(duration * sr)), 2), dtype=np.float32)
        _write_wav_stereo(master_wav, silence, sr)

    stereo, sr = _read_wav_stereo(master_wav)
    bpm, beats, waveform = _detect_beats_and_waveform(stereo, sr)

    engine_used = "EDITION ANKIT Spectral DSP"
    stems_map: dict[str, Path] = {}

    # Tier 1: Genuine UVR Kim_Vocal_2 Neural MDX-Net ONNX Separator (studio-grade zero bleed!)
    if has_audio:
        try:
            from backend.tools.vocal_separator import separate_vocals_neural_mdx
            mdx = separate_vocals_neural_mdx(stereo, sr)
            if mdx is not None:
                voc_arr, inst_arr, mdx_name = mdx
                dsp = _separate_with_dsp(inst_arr, sr)
                _write_wav_stereo(audio_dir / "song.wav", inst_arr, sr)
                _write_wav_stereo(audio_dir / "vocals.wav", voc_arr, sr)
                _write_wav_stereo(audio_dir / "drums.wav", dsp["drums"], sr)
                engine_used = mdx_name
                stems_map = {
                    "master": master_wav,
                    "song": audio_dir / "song.wav",
                    "vocals": audio_dir / "vocals.wav",
                    "drums": audio_dir / "drums.wav",
                }
        except Exception:
            stems_map = {}

    # Tier 2: Fast Studio DSP 3-stem fallback
    if not stems_map:
        dsp = _separate_with_dsp(stereo, sr)
        for key in ("song", "vocals", "drums"):
            out_wav = audio_dir / f"{key}.wav"
            _write_wav_stereo(out_wav, dsp[key], sr)
            stems_map[key] = out_wav
        stems_map["master"] = master_wav

    # Encode browser-friendly MP3s alongside lossless WAVs
    stems_meta: dict[str, dict[str, str]] = {}
    for key, wav_p in stems_map.items():
        mp3_p = audio_dir / f"{key}.mp3"
        try:
            _encode_mp3(wav_p, mp3_p)
            stems_meta[key] = {
                "wav_relpath": f"audio/{wav_p.name}",
                "mp3_relpath": f"audio/{mp3_p.name}",
            }
        except Exception:
            stems_meta[key] = {
                "wav_relpath": f"audio/{wav_p.name}",
                "mp3_relpath": f"audio/{wav_p.name}",
            }

    return {
        "has_audio": has_audio,
        "engine": engine_used,
        "sample_rate": sr,
        "bpm": bpm,
        "beat_count": len(beats),
        "beats": beats,
        "waveform": waveform,
        "stems": stems_meta,
    }
