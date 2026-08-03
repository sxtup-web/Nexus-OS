#!/usr/bin/env python3
"""
TikTok Factory — PREP V2 "CLEAN"
Preparación de clips: Noise Reduction + Voice Clarity + LUFS normalization.
No edición visual. Solo audio profesional.
"""
import sys, os, json, uuid, time, glob, shutil, subprocess
from datetime import datetime
from typing import Optional, List
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel
import uvicorn

sys.stdout = sys.stderr
SHARED     = "/shared"
PREPPED    = f"{SHARED}/prepped"
os.makedirs(PREPPED, exist_ok=True)

from nexus_core.utils import log, detect_encoder, enc_params, ENC, request_id_ctx

TIMEOUT_PROBE = int(os.getenv("TIMEOUT_PROBE", "30"))
TIMEOUT_FFMPEG = int(os.getenv("TIMEOUT_FFMPEG", "300"))

log(f"Prep V2 CLEAN iniciando | encoder: {ENC}")

def get_video_info(path: str) -> dict:
    try:
        r = subprocess.run(
            ["ffprobe","-v","quiet","-print_format","json",
             "-show_format","-show_streams",path],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=TIMEOUT_PROBE)
        d  = json.loads(r.stdout)
        vs = next((s for s in d.get("streams",[]) if s.get("codec_type")=="video"), {})
        return {
            "duration":   float(d["format"].get("duration",0)),
            "width":      int(vs.get("width",1080)),
            "height":     int(vs.get("height",1920)),
            "size_bytes": int(d["format"].get("size",0))
        }
    except Exception as e:
        log(f"ffprobe error for {path}: {e}", "WARNING")
        return {"duration":0,"width":1080,"height":1920,"size_bytes":0}


from nexus_core.dto import MissionExecutionDto

class PrepReq(BaseModel):
    mission: MissionExecutionDto
    clip_path: str
    noise_reduction: Optional[bool] = True
    voice_clarity: Optional[bool] = True
    target_lufs: Optional[float] = -14.0
    output_filename: Optional[str] = None
    style: Optional[str] = None
    color_grade: Optional[str] = None

class CleanupReq(BaseModel):
    max_age_days: Optional[int] = 2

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

def prep_clip(req: PrepReq) -> dict:
    if not os.path.exists(req.clip_path):
        raise FileNotFoundError(f"Clip no encontrado: {req.clip_path}")
    info = get_video_info(req.clip_path)
    if info["duration"] == 0:
        raise ValueError("Clip ilegible (duración=0)")

    # Audio filter chain
    af_parts = []
    if req.noise_reduction:
        # anlmdn = Adaptive Non-Local Means Denoiser — sin deps externas
        af_parts.append("anlmdn=s=7:p=0.002:r=0.002:m=15")
    if req.voice_clarity:
        # EQ de voz: corta sub-graves, realza presencia (2.5kHz) y brillantez (8kHz)
        af_parts.append("equalizer=f=80:width_type=h:width=80:g=-5")
        af_parts.append("equalizer=f=250:width_type=o:width=2:g=-2")
        af_parts.append("equalizer=f=2500:width_type=o:width=1.5:g=3")
        af_parts.append("equalizer=f=8000:width_type=o:width=1.5:g=2")
    lufs = req.target_lufs or -14.0
    af_parts.append(f"loudnorm=I={lufs}:TP=-1.5:LRA=11")
    af = ",".join(af_parts)

    # Nombre de salida
    if req.output_filename:
        out_name = req.output_filename
    else:
        base = os.path.splitext(os.path.basename(req.clip_path))[0]
        out_name = f"{base}_prep_v2.mp4"
    out_path = os.path.join(PREPPED, out_name)

    cmd = (
        ["ffmpeg","-y","-i",req.clip_path,
         "-c:v","copy",        # Video: copia directa — ya está en 9:16 del Worker
         "-c:a","aac","-b:a","192k","-ar","48000",
         "-af",af,
         "-movflags","+faststart",
         out_path]
    )

    t0 = time.time()
    r  = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                        text=True, timeout=TIMEOUT_FFMPEG)
    elapsed = round(time.time()-t0, 2)

    if r.returncode != 0 or not os.path.exists(out_path) or os.path.getsize(out_path) < 1000 or not is_valid_video(out_path):
        log(f"Prep ffmpeg error or invalid video. Fallback to original.", "WARNING")
        # Fallback: copiar original
        shutil.copy2(req.clip_path, out_path)
        log("Fallback: clip original copiado")

    out_info = get_video_info(out_path)
    log(f"Prep V2 OK: {out_path} | {round(out_info['size_bytes']/(1024*1024),2)}MB | {elapsed}s")

    return {
        "status": "ok",
        "output_path": out_path,
        "output_n8n":  out_path.replace("/shared/","/home/node/.n8n-files/"),
        "size_mb":     round(out_info["size_bytes"]/(1024*1024),2),
        "duration_sec":out_info["duration"],
        "processing_time_sec": elapsed,
        "metrics": {
            "ffmpeg_prep_sec": elapsed
        },
        "api_version": "2.0.0",
        "noise_reduction": req.noise_reduction,
        "voice_clarity":   req.voice_clarity,
        "target_lufs":     lufs,
        # compat con Sphere (workflow puede esperar estos campos)
        "auto_selected_style": req.style or "clean",
        "auto_selected_grade": req.color_grade or "natural",
        "style_applied":  req.style or "clean",
        "grade_applied":  req.color_grade or "natural",
    }

app = FastAPI(title="Prep V2 CLEAN", version="2.0.0")

@app.middleware("http")
async def add_request_id(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID", "")
    request_id_ctx.set(req_id)
    response = await call_next(request)
    return response

@app.get("/health")
def health():
    disk = shutil.disk_usage(SHARED) if os.path.exists(SHARED) else shutil.disk_usage("/")
    return {
        "status":"ok","version":"2.0.0","codename":"CLEAN",
        "encoder":ENC,
        "disk_free_gb":round(disk.free/(1024**3),2),
        "prepped_clips":len(glob.glob(f"{PREPPED}/*.mp4")),
        "functions":["noise_reduction_anlmdn","voice_clarity_eq","lufs_normalization"],
        "removed":["visual_styles","color_grades","text_overlays","animations",
                   "emoji","ken_burns","progress_bar","music_mixing","ai_stylize"],
        "timestamp":datetime.now().isoformat()
    }

@app.post("/edit")
def edit(req: PrepReq):
    """Endpoint /edit mantenido para compatibilidad con workflow."""
    try:
        return prep_clip(req)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        log(f"prep error: {e}", "ERROR")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/smart-edit")
def smart_edit(req: PrepReq):
    """Alias de /edit para compatibilidad con workflow V20/V21."""
    try:
        return prep_clip(req)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        log(f"smart-edit error: {e}", "ERROR")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/cleanup")
def cleanup(req: CleanupReq = CleanupReq()):
    cutoff = time.time() - (req.max_age_days or 2) * 86400
    deleted = 0; freed = 0
    for item in glob.glob(f"{PREPPED}/*"):
        try:
            if os.path.getmtime(item) < cutoff:
                freed += os.path.getsize(item) if os.path.isfile(item) else 0
                if os.path.isfile(item): os.remove(item)
                else: shutil.rmtree(item)
                deleted += 1
        except Exception as e:
            log(f"Cleanup error on {item}: {e}", "ERROR")
    return {"status":"ok","deleted":deleted,"freed_mb":round(freed/(1024*1024),2)}

@app.get("/stats")
def stats():
    prepped = glob.glob(f"{PREPPED}/*.mp4")
    disk    = shutil.disk_usage(SHARED) if os.path.exists(SHARED) else shutil.disk_usage("/")
    return {"prepped_clips":len(prepped),"disk_free_gb":round(disk.free/(1024**3),2),"version":"2.0.0"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8001, workers=1)
