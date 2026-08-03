import os
import sys
import glob
import subprocess
import json
from datetime import datetime
from typing import List
from contextvars import ContextVar

request_id_ctx: ContextVar[str] = ContextVar("request_id", default="")

def log(msg: str, level: str = "INFO"):
    entry = {
        "timestamp": datetime.now().isoformat(),
        "level": level,
        "message": msg,
        "requestId": request_id_ctx.get()
    }
    print(json.dumps(entry), file=sys.stderr)

def detect_encoder() -> str:
    env_enc = os.environ.get("FFMPEG_ENCODER")
    if env_enc:
        log(f"Encoder (forzado por env): {env_enc}")
        return env_enc
    try:
        r = subprocess.run(["ffmpeg","-hide_banner","-encoders"],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=10)
        o = r.stdout
        if "h264_nvenc"   in o: log("Encoder: h264_nvenc");  return "h264_nvenc"
        if "h264_vaapi"   in o and glob.glob("/dev/dri/render*"):
            log("Encoder: h264_vaapi"); return "h264_vaapi"
        if "h264_qsv"     in o: log("Encoder: h264_qsv");    return "h264_qsv"
        if "h264_v4l2m2m" in o: log("Encoder: h264_v4l2m2m");return "h264_v4l2m2m"
    except Exception as e:
        log(f"detect_encoder error: {e}", "DEBUG")
    log("Encoder: libx264 (software)")
    return "libx264"

ENC = detect_encoder()

def enc_params() -> List[str]:
    if ENC == "libx264":    return ["-crf","22","-preset","ultrafast"]
    if ENC == "h264_nvenc": return ["-cq","22","-preset","p4","-tune","hq"]
    if ENC in ("h264_vaapi","h264_v4l2m2m"): return ["-b:v","5M"]
    if ENC == "h264_qsv":   return ["-global_quality","22"]
    return ["-crf","22"]
