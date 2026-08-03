#!/usr/bin/env python3
"""
TikTok Factory — WORKER V24 "APEX CLIP"
Motor de descarga y corte optimizado para monetización.
Plataformas: TikTok | Instagram Reels | YouTube Shorts
Clips: 30-45s (sweet spot viral + monetización)
Formato: 9:16 siempre | Audio: -14 LUFS limpio
"""
import sys, os, json, uuid, time, glob, shutil, re, subprocess
from datetime import datetime
from typing import Optional, List, Dict
from concurrent.futures import ThreadPoolExecutor
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field
import uvicorn
from nexus_core.utils import request_id_ctx

TIMEOUT_PROBE = int(os.getenv("TIMEOUT_PROBE", "30"))
TIMEOUT_AUDIO = int(os.getenv("TIMEOUT_AUDIO", "30"))
TIMEOUT_SILENCE = int(os.getenv("TIMEOUT_SILENCE", "60"))
TIMEOUT_ENCODE = int(os.getenv("TIMEOUT_ENCODE", "600"))
TIMEOUT_THUMB = int(os.getenv("TIMEOUT_THUMB", "15"))
TIMEOUT_DOWNLOAD = int(os.getenv("TIMEOUT_DOWNLOAD", "660"))

app = FastAPI()

from fastapi.responses import JSONResponse
from fastapi import Request

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    from nexus_core.utils import log
    log(f"Unhandled exception in {request.url.path}: {exc}", "ERROR")
    return JSONResponse(status_code=500, content={"detail": str(exc)})

sys.stdout = sys.stderr

SHARED         = "/shared"
DOWNLOADS_DIR  = f"{SHARED}/downloads"
CLIPS_DIR      = f"{SHARED}/clips"
TRANSCRIPTS_DIR= f"{SHARED}/transcripts"
PREVIEWS_DIR   = f"{SHARED}/previews"
COOKIES_FILE   = f"{SHARED}/cookies.txt"

for d in [DOWNLOADS_DIR, CLIPS_DIR, TRANSCRIPTS_DIR, PREVIEWS_DIR]:
    os.makedirs(d, exist_ok=True)

JOBS: Dict[str, dict] = {}
_pool = ThreadPoolExecutor(max_workers=2)

from nexus_core.utils import log, detect_encoder, enc_params, ENC, request_id_ctx
from nexus_core.dto import MissionExecutionDto

@app.middleware("http")
async def add_request_id(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID", "")
    request_id_ctx.set(req_id)
    response = await call_next(request)
    return response

# ── WHISPER (carga única) ────────────────────────────────────────────
_whisper_model = None
def get_whisper():
    global _whisper_model
    if _whisper_model: return _whisper_model
    try:
        import whisper
        _whisper_model = whisper.load_model("tiny")
        log("Whisper tiny cargado OK")
        return _whisper_model
    except Exception as e:
        log(f"Whisper no disponible: {e}", "WARNING")
        return None

# ── HOOK KEYWORDS (inglés) ───────────────────────────────────────────
HOOK_KW = [
    "secret","never","always","truth","shocking","warning","revealed","insane",
    "nobody","unbelievable","mistake","hack","trick","you need","stop doing",
    "start doing","most people","changed my","the real","actually works",
    "blew my mind","game changer","what they","don't tell","you won't believe"
]

def hook_score(text: str) -> float:
    if not text: return 0.0
    tl = text.lower()
    hits = sum(1 for kw in HOOK_KW if kw in tl)
    return min(100.0, hits * 12.0)

# ── VIDEO INFO ────────────────────────────────────────────────────────
def video_info(path: str) -> dict:
    try:
        r = subprocess.run(
            ["ffprobe","-v","quiet","-print_format","json",
             "-show_format","-show_streams",path],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=TIMEOUT_PROBE)
        d = json.loads(r.stdout)
        vs  = next((s for s in d.get("streams",[]) if s.get("codec_type")=="video"), {})
        aus = next((s for s in d.get("streams",[]) if s.get("codec_type")=="audio"), {})
        dur = float(d["format"].get("duration",0))
        fp  = vs.get("r_frame_rate","30/1").split("/")
        fps = float(fp[0])/float(fp[1]) if len(fp)==2 and float(fp[1]) else 30.0
        return {
            "duration":   dur,
            "width":      int(vs.get("width",1920)),
            "height":     int(vs.get("height",1080)),
            "fps":        round(fps,2),
            "size_bytes": int(d["format"].get("size",0)),
            "has_audio":  bool(aus)
        }
    except Exception as e:
        log(f"video_info error: {e}", "ERROR")
        return {"duration":0,"width":1920,"height":1080,"fps":30.0,"size_bytes":0,"has_audio":True}

# ── REFRAME 9:16 ─────────────────────────────────────────────────────
def reframe_filter(w: int, h: int) -> str:
    """Convierte cualquier aspecto a 9:16 1080x1920 limpio."""
    if w == 0 or h == 0:
        return "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,format=yuv420p"
    aspect = w / h
    if aspect > 1.5:
        # Horizontal (16:9) → crop centrado + escalar
        return ("crop=min(iw\\,ih*9/16):ih:(iw-min(iw\\,ih*9/16))/2:0,"
                "scale=1080:1920:force_original_aspect_ratio=decrease,"
                "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,format=yuv420p")
    elif abs(aspect - 1.0) < 0.15:
        # Cuadrado → padding arriba y abajo
        return "scale=1080:1080,pad=1080:1920:0:420:black,format=yuv420p"
    else:
        # Ya vertical o casi
        return ("scale=1080:1920:force_original_aspect_ratio=decrease,"
                "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,format=yuv420p")

# ── ANÁLISIS DE AUDIO ────────────────────────────────────────────────
def analyze_audio(path: str, n_segs: int = 20) -> List[dict]:
    """Analiza energía y speech score por segmento usando ffmpeg astats."""
    try:
        info = video_info(path)
        total = info["duration"]
        if total <= 0: return []
        seg_dur = total / n_segs
        results = []
        for i in range(n_segs):
            start = i * seg_dur
            cmd = ["ffmpeg","-ss",str(round(start,2)),"-t",str(round(seg_dur,2)),
                   "-i",path,"-vn","-af","astats=metadata=1:reset=1","-f","null","-"]
            r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                               text=True, timeout=TIMEOUT_AUDIO)
            rms = 0.0; zcr = 0.0
            for line in r.stderr.split("\n"):
                if "RMS level dB" in line:
                    try: rms = abs(float(line.split(":")[-1].strip()))
                    except ValueError as e: log(f"Error parsing RMS: {e}", "DEBUG")
                if "Zero crossings" in line:
                    try: zcr = float(line.split(":")[-1].strip())
                    except ValueError as e: log(f"Error parsing ZCR: {e}", "DEBUG")
            speech = min(100.0, zcr * 45 + rms * 0.3)
            results.append({
                "index":i,"start":round(start,2),
                "end":round(start+seg_dur,2),
                "energy":rms,"zcr":zcr,"speech":round(speech,1)
            })
            log(f"Analizado segmento {i+1}/{n_segs}", "DEBUG")
        return results
    except Exception as e:
        log(f"analyze_audio error: {e}", "ERROR")
        return []

def detect_silences(path: str) -> List[dict]:
    try:
        r = subprocess.run(
            ["ffmpeg","-i",path,"-vn","-af","silencedetect=n=-35dB:d=0.5","-f","null","-"],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=TIMEOUT_SILENCE)
        silences = []
        starts = re.findall(r"silence_start: ([\d.]+)", r.stderr)
        ends   = re.findall(r"silence_end: ([\d.]+)", r.stderr)
        for s,e in zip(starts,ends):
            silences.append({"start":float(s),"end":float(e)})
        return silences
    except Exception as e:
        log(f"detect_silences error: {e}", "ERROR")
        return []

# ── SCORING VIRAL MULTIMODAL ─────────────────────────────────────────
def score_segments(segs: List[dict], total: float, silences: List[dict],
                   clip_dur: float, transcript: str = "") -> List[dict]:
    """Score multimodal: energía + speech + posición + silencio + hook + diversidad."""
    if not segs: return []
    scored = []
    used: List[float] = []

    for seg in segs:
        start = seg["start"]
        if start + clip_dur > total: continue
        if start < 8 or start > total - clip_dur - 4: continue

        s = 0.0
        # Energía de audio (0-25)
        s += min(25, seg.get("energy",0) * 0.35)
        # Speech score (0-20)
        s += min(20, seg.get("speech",50) * 0.18)
        # Posición — primer 35% es oro
        pos = start / max(total,1)
        if pos < 0.25:   s += 22
        elif pos < 0.45: s += 14
        elif pos < 0.65: s += 7
        else:            s += 2
        # Sin silencio al inicio
        in_sil = any(sl["start"] <= start <= sl["end"] for sl in silences)
        s += -18 if in_sil else 9
        # Hook keywords en transcripción
        s += hook_score(transcript) * 0.12
        # Diversidad respecto a clips ya seleccionados
        if used:
            dist = min(abs(start - u) for u in used)
            if dist < clip_dur * 1.15: s -= 20
            elif dist > clip_dur * 2:  s += 7
        scored.append({**seg, "viral_raw": round(s,2)})

    return sorted(scored, key=lambda x: x["viral_raw"], reverse=True)

# ── VERIFICACIÓN DE SALIDA (FFPROBE) ─────────────────────────────────
def is_valid_video(path: str) -> bool:
    cmd = [
        "ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", path
    ]
    try:
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=TIMEOUT_PROBE)
        if r.returncode != 0:
            return False
        data = json.loads(r.stdout)
        streams = data.get("streams", [])
        has_video = any(s.get("codec_type") == "video" for s in streams)
        has_audio = any(s.get("codec_type") == "audio" for s in streams)
        return has_video and has_audio
    except Exception as e:
        log(f"is_valid_video error: {e}", "DEBUG")
        return False

# ── ENCODE CLIP ──────────────────────────────────────────────────────
def encode_clip(src: str, dst: str, start: float, dur: float,
                w: int, h: int, normalize: bool = True) -> bool:
    vf = reframe_filter(w, h)
    af = "loudnorm=I=-14:TP=-1.5:LRA=11" if normalize else "aresample=44100"
    cmd = (
        ["ffmpeg","-y","-ss",str(round(start,3)),"-i",src,
         "-t",str(round(dur,3)),"-vf",vf,"-c:v",ENC]
        + enc_params()
        + ["-c:a","aac","-b:a","128k","-af",af,
           "-movflags","+faststart","-pix_fmt","yuv420p",
           "-threads","0",dst]
    )
    try:
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                           text=True, timeout=TIMEOUT_ENCODE)
        if r.returncode != 0:
            log(f"encode error: {r.stderr[-300:]}", "ERROR")
            return False
        if not (os.path.exists(dst) and os.path.getsize(dst) > 1000):
            log(f"encode error: file too small or missing", "ERROR")
            return False
        if not is_valid_video(dst):
            log(f"encode error: invalid video (no audio/video streams)", "ERROR")
            return False
        return True
    except Exception as e:
        log(f"encode exception: {e}", "ERROR")
        return False

def extract_thumb(clip: str, dst: str) -> bool:
    try:
        inf = video_info(clip)
        t   = inf["duration"] * 0.25
        r   = subprocess.run(
            ["ffmpeg","-ss",str(t),"-i",clip,"-vframes","1","-q:v","2",dst,"-y"],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=TIMEOUT_THUMB)
        return r.returncode == 0 and os.path.exists(dst)
    except Exception as e:
        log(f"extract_thumb error: {e}", "ERROR")
        return False

def transcribe_video(path: str) -> Optional[str]:
    m = get_whisper()
    if not m: return None
    try:
        res  = m.transcribe(path, task="transcribe", language="en")
        base = os.path.splitext(os.path.basename(path))[0]
        srt  = os.path.join(TRANSCRIPTS_DIR, f"{base}.srt")
        with open(srt, "w", encoding="utf-8") as f:
            for i,seg in enumerate(res.get("segments",[])):
                f.write(f"{i+1}\n{seg['start']:.3f} --> {seg['end']:.3f}\n{seg['text'].strip()}\n\n")
        log(f"SRT: {srt}")
        return srt
    except Exception as e:
        log(f"transcribe error: {e}", "ERROR")
        raise RuntimeError(f"Whisper transcription failed: {e}")

def srt_to_text(srt_path: str) -> str:
    try:
        with open(srt_path,"r",encoding="utf-8") as f:
            content = f.read()
        lines = []
        for line in content.split("\n"):
            l = line.strip()
            if not l or l.isdigit() or "-->" in l: continue
            lines.append(l)
        return " ".join(lines)
    except Exception as e:
        log(f"srt_to_text error: {e}", "ERROR")
        return ""

# ── MOTOR DE CLIPS ───────────────────────────────────────────────────
def generate_clips_core(video_path: str, num_clips: int, min_dur: int,
                        max_dur: int, niche: str) -> dict:
    """Motor principal. Devuelve dict con clips, srt_path, transcript_text."""
    out_id  = uuid.uuid4().hex[:8]
    out_dir = os.path.join(CLIPS_DIR, out_id)
    os.makedirs(out_dir, exist_ok=True)

    info  = video_info(video_path)
    total = info["duration"]
    w, h  = info["width"], info["height"]

    log(f"V24 | {total:.1f}s | {w}x{h} | enc:{ENC}")

    if total < 10:
        return {"clips":[], "srt_path":None, "transcript":"", "output_dir":out_dir}

    # Ajustar según duración real del video
    if total < 45:
        num_clips = 1
        max_dur   = min(max_dur, int(total * 0.6))
        min_dur   = max(10, int(total * 0.25))
    elif total < 120:
        num_clips = min(num_clips, 2)
        max_dur   = min(max_dur, int(total * 0.4))
        min_dur   = max(min_dur, 15)
    else:
        max_dur = min(max_dur, 45)
        min_dur = max(min_dur, 25)

    max_dur = max(min_dur + 3, max_dur)

    # Transcripción
    log("Transcribiendo...")
    t_transcribe = time.time()
    srt_path = transcribe_video(video_path)
    transcript = srt_to_text(srt_path) if srt_path else ""
    t_transcribe_elapsed = round(time.time() - t_transcribe, 2)

    # Análisis de audio
    n_segs = min(30, max(8, int(total / 7)))
    log(f"Analizando {n_segs} segmentos de audio...")
    t_analyze = time.time()
    audio_segs = analyze_audio(video_path, n_segs)

    # Silencios
    silences = detect_silences(video_path)
    log(f"Silencios detectados: {len(silences)}")
    t_analyze_elapsed = round(time.time() - t_analyze, 2)

    # Scoring
    if audio_segs:
        scored = score_segments(audio_segs, total, silences, max_dur, transcript)
    else:
        step = total / (num_clips + 1)
        scored = [{"start":step*(i+1),"energy":50,"speech":50,"viral_raw":60-i*5}
                  for i in range(num_clips) if step*(i+1)+max_dur < total]

    # Selección con diversidad forzada
    selected: List[dict] = []
    used_starts: List[float] = []
    for seg in scored:
        if len(selected) >= num_clips: break
        s = seg["start"]
        if any(abs(s-u) < max_dur * 1.1 for u in used_starts): continue
        selected.append(seg)
        used_starts.append(s)

    # Fallback si no hay suficientes
    if len(selected) < num_clips:
        step = total / (num_clips + 1)
        for i in range(num_clips - len(selected)):
            fb = max(10.0, step * (i+1))
            if fb + max_dur < total and not any(abs(fb-u) < max_dur for u in used_starts):
                selected.append({"start":fb,"viral_raw":40,"energy":30,"speech":40})
                used_starts.append(fb)

    # Render
    clips: List[dict] = []
    t_encode = time.time()
    for rank, seg in enumerate(selected[:num_clips]):
        s = seg["start"]
        # Context-aware cut: empezar justo tras silencio si está cerca
        for sil in silences:
            if abs(sil["end"] - s) < 1.2 and sil["end"] <= s + 0.5:
                s = sil["end"] + 0.08
                break

        try:
            dur = max_dur
            if s + dur > total:
                s   = max(8.0, total - dur - 2)
            if s + dur > total:
                dur = total - s - 1
            if dur < min_dur:
                log(f"Clip {rank+1}: duración insuficiente ({dur:.1f}s), omitiendo")
                continue

            # Score normalizado 60-99
            raw   = seg.get("viral_raw", 60)
            vscore = round(min(99, max(60, 60 + raw * 0.44)), 1)

            fname = f"clip_{rank+1:02d}_score{int(vscore)}_{int(dur)}s_{out_id}.mp4"
            fpath = os.path.join(out_dir, fname)

            log(f"Cortando clip {rank+1} | start={s:.1f}s dur={dur:.1f}s score={vscore}")
            ok = encode_clip(video_path, fpath, s, dur, w, h, normalize=True)
            if not ok:
                log(f"Clip {rank+1} encoding falló", "ERROR")
                continue

            size_mb = round(os.path.getsize(fpath)/(1024*1024), 2)

            cd: dict = {
                "clip_url":   fpath,
                "url":        fpath,
                "clip_path":  fpath,
                "filename":   fname,
                "duration_sec": round(dur, 2),
                "viral_score":  vscore,
                "score":        vscore,
                "start_sec":    round(s, 2),
                "size_mb":      size_mb,
                "rank":         rank + 1,
            }

            # Thumbnail
            tpath = fpath.replace(".mp4","_thumb.jpg")
            if extract_thumb(fpath, tpath):
                cd["thumbnail_path"] = tpath

            clips.append(cd)
            log(f"Clip {rank+1} OK: {size_mb}MB score={vscore}")
        except Exception as exc:
            log(f"Clip {rank+1} generó una excepción: {exc}", "ERROR")
            continue

    t_encode_elapsed = round(time.time() - t_encode, 2)

    return {
        "clips": clips,
        "srt_path": srt_path,
        "transcript": transcript,
        "output_dir": out_dir,
        "metrics": {
            "transcribe_sec": t_transcribe_elapsed,
            "analyze_sec": t_analyze_elapsed,
            "encode_sec": t_encode_elapsed
        }
    }

# ── SABR BYPASS — 5 estrategias ──────────────────────────────────────
STRATS = [
    {"client":"mweb",       "args":["--extractor-args","youtube:player_client=mweb"]},
    {"client":"tv_embed",   "args":["--extractor-args","youtube:player_client=tv_embedded"]},
    {"client":"android_vr", "args":["--extractor-args","youtube:player_client=android_vr"]},
    {"client":"ios",        "args":["--extractor-args","youtube:player_client=ios"]},
    {"client":"default",    "args":[]},
]

def download_core(url: str, quality: str = "720", retries: int = 3) -> dict:
    vid_id  = uuid.uuid4().hex[:8]
    out_dir = os.path.join(DOWNLOADS_DIR, vid_id)
    os.makedirs(out_dir, exist_ok=True)
    fmt = f"bestvideo[height<={quality}][ext=mp4]+bestaudio[ext=m4a]/best[height<={quality}][ext=mp4]/best"
    ck  = ["--cookies", COOKIES_FILE] if os.path.exists(COOKIES_FILE) and os.path.getsize(COOKIES_FILE)>100 else []
    last_err = "Unknown"
    for attempt in range(retries):
        strat = STRATS[attempt % len(STRATS)]
        log(f"Descarga intento {attempt+1}/{retries} client={strat['client']}")
        cmd = (["yt-dlp","-f",fmt,"--merge-output-format","mp4","--no-playlist",
                "--restrict-filenames","--no-warnings","--socket-timeout","30",
                "-o",f"{out_dir}/source.%(ext)s"] + strat["args"] + ck + [url])
        try:
            t0 = time.time()
            r  = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                text=True, timeout=TIMEOUT_DOWNLOAD)
            elapsed = round(time.time()-t0, 1)
            if r.returncode == 0:
                files = glob.glob(f"{out_dir}/*.mp4")
                if files:
                    vp   = files[0]
                    info = video_info(vp)
                    log(f"Descarga OK {elapsed}s | {info['duration']:.0f}s | {strat['client']}")
                    return {
                        "status":"ok","video_path":vp,"local_path":vp,
                        "duration_sec":round(info["duration"],2),
                        "width":info["width"],"height":info["height"],
                        "fps":info["fps"],"size_mb":round(info["size_bytes"]/(1024*1024),2),
                        "download_time_sec":elapsed,"client_used":strat["client"]
                    }
            last_err = r.stderr[-300:]
            time.sleep(2 ** attempt)
        except subprocess.TimeoutExpired:
            last_err = "Timeout"
            log(f"Timeout intento {attempt+1}", "WARNING")
        except Exception as e:
            last_err = str(e)
            log(f"Excepción intento {attempt+1}: {e}", "ERROR")
    raise HTTPException(status_code=500, detail=f"Download failed after {retries} attempts: {last_err}")

# ── LOAD LIMITS ──────────────────────────────────────────────────────
try:
    with open(f"{SHARED}/limits.json", "r") as f:
        _limits = json.load(f)
        MIN_LIMITS = _limits.get("minDurationLimits", {"ge": 15, "le": 60, "default": 30})
        MAX_LIMITS = _limits.get("maxDurationLimits", {"ge": 20, "le": 180, "default": 60})
except Exception as e:
    log(f"Failed to load constraints: {e}", "WARNING")
    MIN_LIMITS = {"ge": 15, "le": 60, "default": 30}
    MAX_LIMITS = {"ge": 20, "le": 180, "default": 60}

# ── PYDANTIC MODELS ──────────────────────────────────────────────────
class DownloadReq(BaseModel):
    mission: MissionExecutionDto
    quality: Optional[str] = "720"
    max_retries: Optional[int] = 3

class ClipsReq(BaseModel):
    mission: MissionExecutionDto
    video_path: str

class CleanupReq(BaseModel):
    max_age_days: Optional[int] = 2

# ── FASTAPI ──────────────────────────────────────────────────────────
app = FastAPI(title="Worker V24 APEX CLIP", version="24.0.0")

@app.get("/health")
def health():
    disk  = shutil.disk_usage(SHARED) if os.path.exists(SHARED) else shutil.disk_usage("/")
    clips = len(glob.glob(f"{CLIPS_DIR}/**/*.mp4", recursive=True))
    return {
        "status":"ok","version":"24.0.0","codename":"APEX CLIP",
        "encoder":ENC,
        "whisper_available": get_whisper() is not None,
        "clips_stored":clips,
        "disk_free_gb":round(disk.free/(1024**3),2),
        "clip_target":"30-45s 9:16 English",
        "platforms":"TikTok + Instagram Reels + YouTube Shorts",
        "features":["sabr_bypass_5","multimodal_scoring","silence_detection",
                    "hook_keywords_en","context_aware_cut","whisper_transcription",
                    "reframe_9_16","lufs_normalization","thumbnail_extraction"],
        "timestamp":datetime.now().isoformat()
    }

@app.post("/download")
def download(req: DownloadReq):
    try:
        return download_core(req.mission.brief.url, req.quality or "720", req.max_retries or 3)
    except HTTPException: raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/generate-clips")
def generate_clips(req: ClipsReq):
    if not os.path.exists(req.video_path):
        raise HTTPException(status_code=404, detail=f"Video no encontrado: {req.video_path}")
    t0 = time.time()
    try:
        result = generate_clips_core(
            req.video_path,
            req.mission.brief.count,
            req.mission.brief.duration_sec,
            req.mission.brief.duration_sec + 30,  # Max duration, just adding 30s as buffer for now
            req.mission.brief.niche
        )
        elapsed = round(time.time()-t0, 1)
        return {
            "status":"completed",
            "clips": result["clips"],
            "results": result["clips"],
            "total": len(result["clips"]),
            "output_dir": result["output_dir"],
            "srt_path": result["srt_path"],
            "transcript": result["transcript"][:2000] if result["transcript"] else "",
            "processing_time_sec": elapsed,
            "metrics": result.get("metrics", {}),
            "worker_version":"24.0.0",
            "encoder": ENC
        }
    except Exception as e:
        log(f"generate-clips error: {e}", "ERROR")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/cleanup")
def cleanup(req: CleanupReq):
    cutoff  = time.time() - (req.max_age_days or 2) * 86400
    deleted = 0; freed = 0
    for base in [DOWNLOADS_DIR, CLIPS_DIR, PREVIEWS_DIR]:
        if not os.path.exists(base): continue
        for item in os.listdir(base):
            p = os.path.join(base, item)
            try:
                if os.path.getmtime(p) < cutoff:
                    if os.path.isfile(p):
                        freed += os.path.getsize(p); os.remove(p)
                    elif os.path.isdir(p):
                        freed += sum(os.path.getsize(f)
                                     for f in glob.glob(f"{p}/**/*",recursive=True)
                                     if os.path.isfile(f))
                        shutil.rmtree(p)
                    deleted += 1
            except Exception as e:
                log(f"cleanup error on {item}: {e}", "ERROR")
    return {"status":"ok","deleted":deleted,"freed_mb":round(freed/(1024*1024),2)}

@app.get("/stats")
def stats():
    clips = glob.glob(f"{CLIPS_DIR}/**/*.mp4", recursive=True)
    dls   = glob.glob(f"{DOWNLOADS_DIR}/**/*.mp4", recursive=True)
    disk  = shutil.disk_usage(SHARED) if os.path.exists(SHARED) else shutil.disk_usage("/")
    return {
        "clips_count":len(clips),"downloads_count":len(dls),
        "clips_size_mb":round(sum(os.path.getsize(f) for f in clips if os.path.exists(f))/(1024*1024),2),
        "disk_free_gb":round(disk.free/(1024**3),2),
        "encoder":ENC,"version":"24.0.0"
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000, workers=1)
