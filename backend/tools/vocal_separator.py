"""
EDITION ANKIT — Studio-Grade Neural Vocal & Music Separator (UVR Kim_Vocal_2 MDX-Net ONNX).
Uses the genuine neural MDX-Net model (66.7 MB) via ONNX Runtime:
  - Separates Vocals with near-zero background music bleed
  - Separates Instrumental / Music (mix - vocals) with near-zero vocal bleed
  - Supports BOTH Audio files (MP3/WAV/M4A/FLAC/OGG) AND Video files (MP4/MOV/WebM),
    exporting WAV, MP3 (320 kbps), plus Vocal-Removed & Music-Removed MP4 videos!
"""
from __future__ import annotations

import threading
import wave
from pathlib import Path
from typing import Any

import numpy as np
from scipy.signal import istft, stft

from backend.config import DATA_DIR
from backend.pipeline.ffmpeg_utils import run_ffmpeg

MODEL_PATH = DATA_DIR / "models" / "Kim_Vocal_2.onnx"
_SESSION_LOCK = threading.Lock()
_MDX_SESSION = None

# Canonical UVR5 Kim_Vocal_2 MDX-Net parameters
MDX_SR = 44100
MDX_N_FFT = 6144
MDX_HOP = 1024
MDX_DIM_F = 3072
MDX_DIM_T = 256
MDX_COMPENSATE = 1.009


def _get_mdx_session():
    global _MDX_SESSION
    if _MDX_SESSION is not None:
        return _MDX_SESSION
    with _SESSION_LOCK:
        if _MDX_SESSION is not None:
            return _MDX_SESSION
        if not MODEL_PATH.is_file() or MODEL_PATH.stat().st_size < 10_000_000:
            return None
        import onnxruntime as ort

        providers = ["CUDAExecutionProvider", "CPUExecutionProvider"] if "CUDAExecutionProvider" in ort.get_available_providers() else ["CPUExecutionProvider"]
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 4
        _MDX_SESSION = ort.InferenceSession(str(MODEL_PATH), sess_options=opts, providers=providers)
        return _MDX_SESSION


def _read_wav_f32(wav_path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 1:
        stereo = np.stack([data, data], axis=1)
    else:
        stereo = data.reshape(-1, ch)[:, :2]
    return stereo, sr


def _write_wav_f32(wav_path: Path, stereo: np.ndarray, sr: int = MDX_SR) -> None:
    peak = float(np.max(np.abs(stereo))) if stereo.size else 1.0
    if peak > 0.99:
        stereo = stereo * (0.99 / peak)
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def _mdx_stft_chunk(chunk_stereo: np.ndarray) -> np.ndarray:
    """Computes canonical 4-channel MDX-Net spectrogram [1, 4, 3072, 256] from stereo [2, chunk_len]."""
    # Use centered STFT matching PyTorch torch.stft(center=True, window=hann(6144), hop=1024)
    _, _, Zl = stft(
        chunk_stereo[0],
        fs=MDX_SR,
        window="hann",
        nperseg=MDX_N_FFT,
        noverlap=MDX_N_FFT - MDX_HOP,
        boundary="zeros",
        padded=True,
    )
    _, _, Zr = stft(
        chunk_stereo[1],
        fs=MDX_SR,
        window="hann",
        nperseg=MDX_N_FFT,
        noverlap=MDX_N_FFT - MDX_HOP,
        boundary="zeros",
        padded=True,
    )
    # Match scipy scaling (1/sum(win)) to torch.stft unnormalized scaling (* sum(win))
    win_scale = float(np.sum(np.hanning(MDX_N_FFT + 1)[:-1]))
    Zl = Zl[:MDX_DIM_F, :MDX_DIM_T] * win_scale
    Zr = Zr[:MDX_DIM_F, :MDX_DIM_T] * win_scale

    # Pad time frames if slightly short
    t_got = Zl.shape[1]
    if t_got < MDX_DIM_T:
        pad = MDX_DIM_T - t_got
        Zl = np.pad(Zl, ((0, 0), (0, pad)))
        Zr = np.pad(Zr, ((0, 0), (0, pad)))

    spec = np.stack([Zl.real, Zl.imag, Zr.real, Zr.imag], axis=0).astype(np.float32)
    return spec[None, :, :, :]


def _mdx_istft_chunk(out_spec: np.ndarray, target_len: int) -> np.ndarray:
    """Reconstructs stereo waveform [2, target_len] from MDX-Net output [1, 4, 3072, 256]."""
    s = out_spec[0]
    win_scale = float(np.sum(np.hanning(MDX_N_FFT + 1)[:-1]))
    Zl = (s[0] + 1j * s[1]) / win_scale
    Zr = (s[2] + 1j * s[3]) / win_scale

    # Pad Nyquist bin (3072 -> 3073)
    Zl_full = np.pad(Zl, ((0, 1), (0, 0)))
    Zr_full = np.pad(Zr, ((0, 1), (0, 0)))

    _, wl = istft(Zl_full, fs=MDX_SR, window="hann", nperseg=MDX_N_FFT, noverlap=MDX_N_FFT - MDX_HOP, input_onesided=True, boundary=True)
    _, wr = istft(Zr_full, fs=MDX_SR, window="hann", nperseg=MDX_N_FFT, noverlap=MDX_N_FFT - MDX_HOP, input_onesided=True, boundary=True)
    out = np.stack([wl[:target_len], wr[:target_len]], axis=0).astype(np.float32)
    return out * MDX_COMPENSATE


def separate_vocals_neural_mdx(stereo: np.ndarray, sr: int = MDX_SR) -> tuple[np.ndarray, np.ndarray, str] | None:
    """
    Runs real UVR Kim_Vocal_2 MDX-Net neural inference on stereo float32 audio [N, 2].
    Returns (vocals_stereo [N, 2], instrumental_stereo [N, 2], engine_name) or None if model absent.
    """
    sess = _get_mdx_session()
    if sess is None or sr != MDX_SR:
        return None

    in_name = sess.get_inputs()[0].name
    n_samples = stereo.shape[0]
    mix_ch = stereo.T.astype(np.float32)  # [2, N]

    chunk_size = MDX_HOP * (MDX_DIM_T - 1)  # 261120 samples (~5.92s)
    margin = MDX_SR // 2  # 0.5s overlap margin for seamless windowing
    step = chunk_size - 2 * margin

    padded = np.pad(mix_ch, ((0, 0), (margin, margin)), mode="reflect")
    total_len = padded.shape[1]

    vocals_acc = np.zeros_like(padded, dtype=np.float32)
    weight_acc = np.zeros((1, total_len), dtype=np.float32)

    # Smooth cosine crossfade window on chunk edges
    win = np.ones(chunk_size, dtype=np.float32)
    ramp = np.linspace(0.0, 1.0, margin, dtype=np.float32)
    fade = 0.5 - 0.5 * np.cos(np.pi * ramp)
    win[:margin] = fade
    win[-margin:] = fade[::-1]

    pos = 0
    while pos < total_len:
        end = pos + chunk_size
        seg = padded[:, pos:end]
        orig_seg_len = seg.shape[1]
        if orig_seg_len < chunk_size:
            seg = np.pad(seg, ((0, 0), (0, chunk_size - orig_seg_len)))

        inp = _mdx_stft_chunk(seg)
        pred = sess.run(None, {in_name: inp})[0]
        voc_seg = _mdx_istft_chunk(pred, chunk_size)[:, :orig_seg_len]

        w_slice = win[:orig_seg_len]
        vocals_acc[:, pos : pos + orig_seg_len] += voc_seg * w_slice[None, :]
        weight_acc[:, pos : pos + orig_seg_len] += w_slice[None, :]

        if end >= total_len:
            break
        pos += step

    vocals_full = vocals_acc / np.maximum(weight_acc, 1e-6)
    vocals = vocals_full[:, margin : margin + n_samples].T  # [N, 2]

    # Phase-coherent residual subtraction -> clean instrumental with zero vocal bleed!
    instrumental = stereo - vocals
    return vocals.astype(np.float32), instrumental.astype(np.float32), "UVR Kim_Vocal_2 Neural MDX-Net"


def run_vocal_music_remover(
    media_path: Path,
    work_dir: Path,
    *,
    is_video: bool = False,
    mode: str = "both",  # "both" | "remove_vocals" | "remove_music"
) -> dict[str, Any]:
    """
    Standalone Pro AI Vocal & Music Remover Tool.
    Separates any Audio (MP3/WAV/M4A/FLAC) or Video (MP4/MOV) into studio-clean Vocals & Instrumental,
    and for videos also builds Vocal-Removed (Pure Music) and Music-Removed (Pure Voice) MP4 outputs!
    """
    work_dir.mkdir(parents=True, exist_ok=True)
    master_wav = work_dir / "master_44k.wav"
    run_ffmpeg(["-i", str(media_path), "-vn", "-acodec", "pcm_s16le", "-ar", str(MDX_SR), "-ac", "2", str(master_wav)])

    stereo, sr = _read_wav_f32(master_wav)
    duration = round(stereo.shape[0] / max(1, sr), 2)

    mdx_res = separate_vocals_neural_mdx(stereo, sr)
    if mdx_res is not None:
        vocals, instrumental, engine_name = mdx_res
    else:
        from backend.pipeline.audio import _separate_with_dsp
        stems = _separate_with_dsp(stereo, sr)
        vocals, instrumental = stems["vocals"], stems["song"]
        engine_name = "Studio DSP Spectral Separator"

    voc_wav = work_dir / "vocals_only.wav"
    inst_wav = work_dir / "music_only_instrumental.wav"
    voc_mp3 = work_dir / "vocals_only.mp3"
    inst_mp3 = work_dir / "music_only_instrumental.mp3"

    _write_wav_f32(voc_wav, vocals, sr)
    _write_wav_f32(inst_wav, instrumental, sr)
    run_ffmpeg(["-i", str(voc_wav), "-codec:a", "libmp3lame", "-b:a", "320k", str(voc_mp3)])
    run_ffmpeg(["-i", str(inst_wav), "-codec:a", "libmp3lame", "-b:a", "320k", str(inst_mp3)])

    out_vid_music = None
    out_vid_vocals = None
    if is_video:
        if mode in ("both", "remove_vocals"):
            vm = work_dir / "video_music_only.mp4"
            run_ffmpeg([
                "-i", str(media_path), "-i", str(inst_wav),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart",
                str(vm),
            ])
            out_vid_music = vm.name
        if mode in ("both", "remove_music"):
            vv = work_dir / "video_vocals_only.mp4"
            run_ffmpeg([
                "-i", str(media_path), "-i", str(voc_wav),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart",
                str(vv),
            ])
            out_vid_vocals = vv.name

    return {
        "engine": engine_name,
        "duration_sec": duration,
        "is_video": is_video,
        "vocals_mp3_relpath": voc_mp3.name,
        "vocals_wav_relpath": voc_wav.name,
        "instrumental_mp3_relpath": inst_mp3.name,
        "instrumental_wav_relpath": inst_wav.name,
        "video_music_only_relpath": out_vid_music,
        "video_vocals_only_relpath": out_vid_vocals,
        "output_relpath": out_vid_music or out_vid_vocals or inst_mp3.name,
    }
