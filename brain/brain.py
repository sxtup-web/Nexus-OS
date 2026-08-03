#!/usr/bin/env python3
"""
TikTok Factory — BRAIN V6 "NEXUS PRIME"
Motor de inteligencia para producción de contenido.
Nuevo: /brief (brief completo de producción) + /hashtags-multi (3 plataformas)
"""
import sys, os, json, uuid, time, sqlite3, re, hashlib
from datetime import datetime
from typing import Optional, List, Dict
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel
import uvicorn

sys.stdout = sys.stderr
SHARED       = "/shared"
DB_PATH      = f"{SHARED}/nexus_brain.db"
OLLAMA_URL   = os.getenv("OLLAMA_URL", "http://172.17.0.1:11434/api/chat")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")
TIMEOUT      = int(os.getenv("OLLAMA_TIMEOUT", "120"))
os.makedirs(SHARED, exist_ok=True)

from nexus_core.utils import log, request_id_ctx

# ── DATABASE ─────────────────────────────────────────────────────────
def get_db():
    c = sqlite3.connect(DB_PATH, timeout=int(os.getenv("DB_TIMEOUT", "30")))
    c.row_factory = sqlite3.Row
    return c

def init_db():
    c = get_db()
    c.executescript("""
    CREATE TABLE IF NOT EXISTS clips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        niche TEXT, channel TEXT DEFAULT 'EN',
        viral_score REAL DEFAULT 0, hook_text TEXT,
        style TEXT, color_grade TEXT,
        publish_date TEXT, actual_views INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT, role TEXT, content TEXT,
        created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        niche TEXT, performance REAL, notes TEXT,
        created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_clips_niche ON clips(niche);
    """)
    c.commit(); c.close()
    log("DB inicializada OK")

init_db()

# ── CACHE ────────────────────────────────────────────────────────────
_cache: Dict[str, dict] = {}

def ck(prompt: str) -> str:
    return hashlib.md5(prompt[:300].encode()).hexdigest()

def cache_get(key: str) -> Optional[str]:
    e = _cache.get(key)
    return e["v"] if e and time.time()-e["t"] < 3600 else None

def cache_set(key: str, val: str):
    if len(_cache) >= 60:
        oldest = min(_cache, key=lambda k: _cache[k]["t"])
        del _cache[oldest]
    _cache[key] = {"v":val,"t":time.time()}

# ── OLLAMA ───────────────────────────────────────────────────────────
def call_ollama(messages: List[dict], temperature: float = 0.7,
                use_cache: bool = True, timeout: int = None, retries: int = 3) -> str:
    import urllib.request
    _t = timeout or TIMEOUT
    prompt_combined = " ".join(m.get("content","") for m in messages)
    key = ck(prompt_combined)
    if use_cache:
        cached = cache_get(key)
        if cached: return cached
    payload = json.dumps({
        "model": OLLAMA_MODEL, "messages": messages, "stream": False,
        "options": {"temperature": temperature, "num_predict": 600}
    }).encode()
    
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(OLLAMA_URL, data=payload,
                                         headers={"Content-Type":"application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=_t) as resp:
                data    = json.loads(resp.read().decode())
                content = data.get("message",{}).get("content","")
                if use_cache: cache_set(key, content)
                return content
        except Exception as e:
            last_err = e
            log(f"Ollama attempt {attempt + 1}/{retries} failed: {e}", "WARNING")
            time.sleep(1 + attempt)
            
    log(f"Ollama failed after {retries} retries. Error: {last_err}", "ERROR")
    raise RuntimeError(f"Ollama service unavailable: {last_err}")

def parse_json(text: str) -> dict:
    if not text: return {}
    for ch in ["{","["]:
        idx = text.find(ch)
        if idx != -1:
            try: return json.loads(text[idx:])
            except Exception as e:
                log(f"JSON parsing error at index {idx}: {e}", "WARNING")
    try: return json.loads(text.strip())
    except Exception as e:
        log(f"Fallback JSON parsing error for text: {text[:100]}: {e}", "ERROR")
        raise ValueError(f"Failed to parse JSON response: {e}")

# ── AGENTES ─────────────────────────────────────────────────────────
REGIONS_EN = ["US","GB","AU","CA","IE","NZ"]
NICHES_EN  = [
    "day trading secrets","passive income online","gym transformation",
    "crypto investing 2026","stock market strategies","financial freedom",
    "side hustle ideas","real estate investing","morning routine millionaire",
    "productivity hacks","mindset shift","wealth building"
]
CONTENT_TYPES = ["educational","listicle","storytelling","controversial",
                  "tutorial","viral_fact","comparison"]

def agent_strategy(niche: str, history_summary: str, avg_score: float,
                   avoid: List[str], doy: int, seed: int) -> dict:
    region = REGIONS_EN[seed % len(REGIONS_EN)]
    ct     = CONTENT_TYPES[seed % len(CONTENT_TYPES)]
    prompt = (f"You are a viral TikTok strategist. Generate strategy for English content.\n"
              f"Niche: {niche} | Region: {region} | Content type: {ct}\n"
              f"History avg score: {avg_score}. Avoid today: {avoid[:3]}\n\n"
              f"Respond ONLY with JSON:\n"
              f'{{"niche":"{niche}","youtube_query":"{niche} secrets 2026",'
              f'"youtube_region":"{region}","clip_duration":35,"num_clips":3,'
              f'"content_type":"{ct}","confidence":78}}')
    resp   = call_ollama([{"role":"user","content":prompt}], temperature=0.6, timeout=int(os.getenv("OLLAMA_TIMEOUT", "120")))
    parsed = parse_json(resp)
    return {
        "niche":          parsed.get("niche", niche),
        "selected_niche": parsed.get("niche", niche),
        "youtube_query":  parsed.get("youtube_query", f"{niche} secrets 2026"),
        "youtube_region": parsed.get("youtube_region", region),
        "clip_duration":  int(parsed.get("clip_duration", 35)),
        "num_clips":      int(parsed.get("num_clips", 3)),
        "content_type":   parsed.get("content_type", ct),
        "confidence":     int(parsed.get("confidence", 75)),
        "channel": "EN", "language": "english"
    }

HOOK_TEMPLATES = {
    "educational":   "What {v} people learned about {n}",
    "listicle":      "5 {n} secrets nobody tells you",
    "storytelling":  "How I changed my life with {n}",
    "controversial": "The {n} truth they don't want you to know",
    "tutorial":      "Step by step {n} for beginners",
    "viral_fact":    "This {n} fact will shock you",
    "comparison":    "{n} strategies compared — which one wins?"
}
CTAS = ["Save this before you forget!","Share this with someone who needs it!",
        "Follow for daily tips like this!","Comment your biggest takeaway below!"]

def agent_script(niche: str, video_title: str, video_views: int,
                 content_type: str) -> dict:
    v_str = (f"{video_views/1e6:.1f}M" if video_views>1e6
             else f"{video_views//1000}K" if video_views>1000
             else str(video_views))
    tpl   = HOOK_TEMPLATES.get(content_type, HOOK_TEMPLATES["educational"])
    hook_local = tpl.replace("{n}",niche).replace("{v}",v_str)
    prompt = (f"Viral TikTok script writer. English only.\n"
              f"Niche: {niche} | Content type: {content_type}\n"
              f"Video: {video_title[:80]} | Views: {v_str}\n\n"
              f"Respond ONLY with JSON:\n"
              f'{{"title_a":"{hook_local}","title_b":"Alt title B","title_c":"Alt title C",'
              f'"hook_text":"{hook_local}","cta":"{CTAS[0]}","description":"Brief desc",'
              f'"optimization_tip":"Strong hook in first 2 seconds"}}')
    resp   = call_ollama([{"role":"user","content":prompt}], temperature=0.75, timeout=int(os.getenv("OLLAMA_TIMEOUT", "120")))
    parsed = parse_json(resp)
    cta_idx = hash(niche) % len(CTAS)
    return {
        "title_a":         parsed.get("title_a", hook_local),
        "title_b":         parsed.get("title_b", f"{niche} tips that actually work"),
        "title_c":         parsed.get("title_c", f"Why most people fail at {niche}"),
        "hook_text":       parsed.get("hook_text", hook_local),
        "cta":             parsed.get("cta", CTAS[cta_idx]),
        "description":     parsed.get("description", f"Learn {niche} strategies."),
        "optimization_tip":parsed.get("optimization_tip", "Bold hook + save CTA in first 3s"),
    }

def agent_hashtags_multi(niche: str) -> dict:
    """Genera 3 sets de hashtags optimizados por plataforma."""
    words = re.sub(r'[^a-zA-Z0-9 ]','',niche).lower().split()
    base  = [f"#{w}" for w in words if len(w)>2]
    prompt = (f"Generate hashtags for viral English {niche} content.\n"
              f"Respond ONLY with JSON:\n"
              f'{{"tiktok":["#fyp","#viral","#{words[0] if words else niche}","#money","#finance"],'
              f'"instagram":["#{words[0] if words else niche}","#investing","#financialfreedom","#reels","#viral"],'
              f'"shorts":["#{words[0] if words else niche}","#shorts","#youtubeshorts","#money","#trending"]}}')
    resp   = call_ollama([{"role":"user","content":prompt}], temperature=0.6, timeout=int(os.getenv("OLLAMA_TIMEOUT", "120")))
    parsed = parse_json(resp)
    base_tag = base[0] if base else f"#{niche.replace(' ','')}"
    return {
        "tiktok":    parsed.get("tiktok",   [base_tag,"#fyp","#viral","#money","#finance","#2026"]),
        "instagram": parsed.get("instagram",[base_tag,"#investing","#financialfreedom","#reels","#viral"]),
        "shorts":    parsed.get("shorts",   [base_tag,"#shorts","#youtubeshorts","#money","#trending"]),
    }

def agent_analyze_transcript(text: str, niche: str) -> dict:
    if not text or len(text.strip()) < 15:
        return {
            "viral_moments":   [],
            "suggested_hook":  f"The {niche} secret nobody talks about",
            "suggested_cta":   "Save this for later!",
            "optimization_tip":"Start with a bold claim in the first 2 seconds"
        }
    prompt = (f"Analyze this transcript for viral TikTok moments. Niche: {niche}\n\n"
              f"Transcript:\n{text[:2000]}\n\n"
              f"Respond ONLY with JSON:\n"
              f'{{"viral_moments":[{{"text":"quote","timestamp":5.0,"score":90}}],'
              f'"suggested_hook":"Hook here","suggested_cta":"CTA here",'
              f'"optimization_tip":"Tip here"}}')
    resp   = call_ollama([{"role":"user","content":prompt}], temperature=0.6, timeout=int(os.getenv("OLLAMA_TIMEOUT", "120")))
    parsed = parse_json(resp)
    if not parsed or "viral_moments" not in parsed:
        # Fallback heurístico
        sents = [s.strip() for s in re.split(r'[.!?]', text) if len(s.strip())>10]
        kw    = ["secret","never","always","truth","shocking","mistake","hack",
                 "revealed","changed","actually","really","honestly"]
        moments = []
        for i,s in enumerate(sents[:25]):
            hits = sum(1 for k in kw if k in s.lower())
            if hits > 0:
                moments.append({"text":s[:80],"timestamp":round(i*3.0,1),"score":min(99,60+hits*12)})
        moments.sort(key=lambda x:x["score"], reverse=True)
        return {
            "viral_moments":   moments[:3],
            "suggested_hook":  f"The {niche} secret they don't want you to know",
            "suggested_cta":   "Save this before you forget!",
            "optimization_tip":"Hook in first 2 seconds + strong CTA at the end"
        }
    return {
        "viral_moments":   parsed.get("viral_moments",[])[:3],
        "suggested_hook":  parsed.get("suggested_hook",f"The {niche} truth revealed"),
        "suggested_cta":   parsed.get("suggested_cta","Save this!"),
        "optimization_tip":parsed.get("optimization_tip","Bold hook + CTA"),
    }

def build_brief_text(niche: str, video_title: str, video_views: int,
                     clips: List[dict], script: dict, hashtags: dict,
                     transcript_analysis: dict) -> str:
    """Construye el brief de producción formateado para Telegram."""
    v_str = (f"{video_views/1e6:.1f}M" if video_views>1e6
             else f"{video_views//1000}K" if video_views>1000
             else str(video_views))
    lines = [
        f"NICHE: {niche.upper()}",
        f"SOURCE: {video_title[:70]}",
        f"VIEWS: {v_str}",
        f"CLIPS: {len(clips)}",
        "",
    ]
    for i, clip in enumerate(clips):
        score   = clip.get("viral_score", clip.get("score", 70))
        dur     = clip.get("duration_sec", clip.get("clip_duration", 30))
        start   = clip.get("start_sec", 0)
        lines.append(f"─── CLIP #{i+1} — Score: {score}/100 | {dur:.0f}s | start:{start:.0f}s ───")
        lines.append(f"HOOK A: {script.get('title_a','')}")
        lines.append(f"HOOK B: {script.get('title_b','')}")
        lines.append(f"HOOK C: {script.get('title_c','')}")
        lines.append(f"CTA: {script.get('cta','')}")
        # Momento viral para este clip
        moments = transcript_analysis.get("viral_moments", [])
        for m in moments[:1]:
            lines.append(f"HOT MOMENT: \"{m.get('text','')[:60]}\" @ {m.get('timestamp',0):.0f}s")
        lines.append(f"OPTIMIZATION: {script.get('optimization_tip','')}")
        lines.append("")
    lines.append(f"HASHTAGS TIKTOK:    {' '.join(hashtags.get('tiktok',[])[:8])}")
    lines.append(f"HASHTAGS INSTAGRAM: {' '.join(hashtags.get('instagram',[])[:8])}")
    lines.append(f"HASHTAGS SHORTS:    {' '.join(hashtags.get('shorts',[])[:8])}")
    lines.append("")
    lines.append(f"DESCRIPTION:\n{script.get('description','')}")
    lines.append("")
    lines.append(f"DOWNLOAD CLIPS: n8n UI → Executions → Open this run → ReadBinaryFile node")
    return "\n".join(lines)

# ── PYDANTIC MODELS ──────────────────────────────────────────────────
class StrategyReq(BaseModel):
    niche: str = "finance"
    history_summary: str = ""
    top_niches: List[str] = []
    avoid_niches: List[str] = []
    avg_score: float = 65
    day_name: str = "Monday"
    hour: int = 9
    niche_ranking: List[dict] = []

class ScriptReq(BaseModel):
    niche: str
    video_title: str = ""
    video_views: int = 0
    hook_style: str = "question"
    platform: str = "tiktok"
    language: str = "english"
    content_type: str = "educational"

class AnalyzeReq(BaseModel):
    text: str
    niche: Optional[str] = "finance"

class HashtagsMultiReq(BaseModel):
    niche: str
    language: str = "english"

from nexus_core.dto import MissionExecutionDto

class BriefReq(BaseModel):
    mission: MissionExecutionDto
    video_title: str = ""
    video_views: int = 0
    clips: List[dict] = []
    script: dict = {}
    hashtags: dict = {}
    transcript_analysis: dict = {}

class SaveClipReq(BaseModel):
    niche: str
    viral_score: float = 0
    hook_text: str = ""
    style: str = "clean"
    color_grade: str = "natural"
    publish_date: str = ""
    channel: str = "EN"
    language: str = "english"
    content_type: str = "educational"
    video_title: str = ""
    views_original: int = 0
    ai_confidence: float = 0

class FeedbackReq(BaseModel):
    video_id: str = ""
    actual_views: int = 0
    performance: str = "average"
    channel: str = "EN"

class ParseIntentReq(BaseModel):
    intent: str
    context_id: Optional[str] = None

# ── APP ──────────────────────────────────────────────────────────────
app = FastAPI(title="Brain V6 NEXUS PRIME", version="6.0.0")

@app.middleware("http")
async def add_request_id(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID", "")
    request_id_ctx.set(req_id)
    response = await call_next(request)
    return response

@app.get("/health")
def health():
    import shutil as sh
    disk = sh.disk_usage(SHARED) if os.path.exists(SHARED) else sh.disk_usage("/")
    ollama_ok = False
    try:
        import urllib.request
        req = urllib.request.Request(OLLAMA_URL.replace("/api/chat","/api/tags"), method="GET")
        with urllib.request.urlopen(req, timeout=int(os.getenv("HEALTH_TIMEOUT", "5"))) as r:
            ollama_ok = r.status == 200
    except Exception as e:
        log(f"Ollama health check error: {e}", "DEBUG")
    try:
        c   = get_db()
        cnt = c.execute("SELECT COUNT(*) as n FROM clips").fetchone()["n"]
        c.close()
    except Exception as e:
        log(f"DB health check error: {e}", "DEBUG")
        cnt = 0
    return {
        "status":"ok","version":"6.0.0","codename":"NEXUS PRIME",
        "ollama_url":OLLAMA_URL,"ollama_model":OLLAMA_MODEL,"ollama_ok":ollama_ok,
        "clips_in_db":cnt,"disk_free_gb":round(disk.free/(1024**3),2),
        "new_endpoints":["/brief","/hashtags-multi"],
        "timestamp":datetime.now().isoformat()
    }

@app.post("/strategy")
def strategy(req: StrategyReq):
    try:
        from datetime import datetime as dt
        doy  = dt.now().timetuple().tm_yday
        seed = (doy * 37 + req.hour) % 100
        return agent_strategy(
            req.niche, req.history_summary, req.avg_score,
            req.avoid_niches, doy, seed
        )
    except Exception as e:
        log(f"strategy error: {e}", "ERROR")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/script")
def script(req: ScriptReq):
    try:
        return agent_script(req.niche, req.video_title, req.video_views, req.content_type)
    except Exception as e:
        log(f"script error: {e}", "ERROR")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze-transcript")
def analyze_transcript(req: AnalyzeReq):
    if not req.text or len(req.text.strip()) < 5:
        raise HTTPException(status_code=400, detail="Texto demasiado corto")
    try:
        return agent_analyze_transcript(req.text, req.niche or "finance")
    except Exception as e:
        log(f"analyze-transcript error: {e}", "ERROR")
        return {
            "viral_moments":[],"suggested_hook":f"The {req.niche} secret",
            "suggested_cta":"Save this!","optimization_tip":"Strong hook in 2s"
        }

@app.post("/hashtags-multi")
def hashtags_multi(req: HashtagsMultiReq):
    """Genera hashtags optimizados para las 3 plataformas en una sola llamada."""
    try:
        return agent_hashtags_multi(req.niche)
    except Exception as e:
        log(f"hashtags-multi error: {e}", "ERROR")
        base = f"#{req.niche.replace(' ','')}"
        return {
            "tiktok":    [base,"#fyp","#viral","#money","#finance","#2026"],
            "instagram": [base,"#investing","#financialfreedom","#reels","#viral"],
            "shorts":    [base,"#shorts","#youtubeshorts","#money","#trending"],
        }

@app.post("/brief")
def brief(req: BriefReq):
    """Genera el brief de producción completo formateado para Telegram."""
    t0 = time.time()
    try:
        # Si no tiene script, generarlo
        t_script_start = time.time()
        sc = req.script
        if not sc or not sc.get("hook_text"):
            sc = agent_script(req.mission.brief.niche, req.video_title, req.video_views, "educational")
        t_script_elapsed = round(time.time() - t_script_start, 2)
        
        # Si no tiene hashtags, generarlos
        t_hashtags_start = time.time()
        ht = req.hashtags
        if not ht or not ht.get("tiktok"):
            ht = agent_hashtags_multi(req.mission.brief.niche)
        t_hashtags_elapsed = round(time.time() - t_hashtags_start, 2)

        brief_text = build_brief_text(
            req.mission.brief.niche, req.video_title, req.video_views,
            req.clips, sc, ht, req.transcript_analysis
        )
        total_elapsed = round(time.time() - t0, 2)
        return {
            "brief_text": brief_text,
            "script":     sc,
            "hashtags":   ht,
            "transcript_analysis": req.transcript_analysis,
            "total_clips": len(req.clips),
            "metrics": {
                "script_generation_sec": t_script_elapsed,
                "hashtags_generation_sec": t_hashtags_elapsed,
                "total_brain_sec": total_elapsed
            }
        }
    except Exception as e:
        log(f"brief error: {e}", "ERROR")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/save-clip")
def save_clip(req: SaveClipReq):
    try:
        c = get_db()
        c.execute(
            "INSERT INTO clips (niche,channel,viral_score,hook_text,style,color_grade,publish_date) "
            "VALUES (?,?,?,?,?,?,?)",
            (req.niche, req.channel, req.viral_score, req.hook_text,
             req.style, req.color_grade, req.publish_date or datetime.now().strftime("%Y-%m-%d"))
        )
        c.commit(); c.close()
        return {"status":"ok","niche":req.niche,"score":req.viral_score}
    except Exception as e:
        log(f"save-clip error: {e}", "ERROR")
        return {"status":"error","detail":str(e)}

@app.post("/feedback")
def feedback(req: FeedbackReq):
    try:
        perf = 100 if req.performance=="viral" else 75 if req.performance=="good" else 50 if req.performance=="average" else 25
        c = get_db()
        c.execute("INSERT INTO feedback (niche,performance,notes) VALUES (?,?,?)",
                  (req.video_id or "unknown", perf, req.performance))
        c.commit(); c.close()
        return {"status":"ok","performance_logged":req.performance}
    except Exception as e:
        return {"status":"error","detail":str(e)}

@app.post("/parse-intent")
def parse_intent(req: ParseIntentReq):
    if not req.intent or len(req.intent.strip()) < 3:
        return {"status": "clarify", "confidence": 0, "clarification_msg": "Por favor, escribe lo que necesitas."}
    
    # Heurística rápida para URL
    url_match = re.search(r'(https?://[^\s]+)', req.intent)
    url = url_match.group(1) if url_match else None
    
    prompt = (
        f"You are the Nexus OS Chief Editor. Parse the user's intent and create a production strategy.\n"
        f"User Input: \"{req.intent}\"\n\n"
        f"Respond ONLY with valid JSON. Extract the platform, niche (objective), count (num_clips), and duration.\n"
        f"Generate a strategic plan (strategy) explaining how you will edit it.\n"
        f"Determine a confidence score (0-100). If no URL is provided, confidence MUST be under 50.\n"
        f"Format:\n"
        f"{{\n"
        f"  \"confidence\": 95,\n"
        f"  \"brief\": {{\n"
        f"    \"url\": \"extracted_url_or_null\",\n"
        f"    \"platform\": \"tiktok/shorts/reels/unknown\",\n"
        f"    \"niche\": \"extracted_niche\",\n"
        f"    \"count\": 3,\n"
        f"    \"duration\": 45,\n"
        f"    \"strategy\": \"I will prioritize X hooks because Y...\"\n"
        f"  }}\n"
        f"}}\n"
    )
    
    try:
        t0 = time.time()
        resp = call_ollama([{"role":"user","content":prompt}], temperature=0.3, timeout=TIMEOUT)
        parsed = parse_json(resp)
        
        # Validación heurística post-LLM
        confidence = parsed.get("confidence", 0)
        brief = parsed.get("brief", {})
        
        # RULE (docs/capabilities/create-mission.md §3):
        # URL must ONLY come from the user's actual text (regex). 
        # LLM-generated URLs in brief.url are DISCARDED — hallucinated URLs are untrusted.
        if not url:
            confidence = min(confidence, 40)
            brief["url"] = None
        else:
            brief["url"] = url
            
        status = "ready" if confidence >= 50 else "clarify"
        clarification_msg = "Necesito un enlace válido de YouTube para comenzar." if not brief.get("url") else "No entiendo bien qué necesitas."
        
        return {
            "status": status,
            "confidence": confidence,
            "brief": brief,
            "clarification_msg": clarification_msg if status == "clarify" else None,
            "latency_sec": round(time.time() - t0, 2)
        }
    except Exception as e:
        log(f"parse-intent error: {e}", "ERROR")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/insights")
def insights():
    try:
        c = get_db()
        total = c.execute("SELECT COUNT(*) as n FROM clips").fetchone()["n"]
        avg   = c.execute("SELECT AVG(viral_score) as a FROM clips").fetchone()["a"] or 0
        top   = c.execute("SELECT niche,COUNT(*) as cnt,AVG(viral_score) as avg_s FROM clips GROUP BY niche ORDER BY avg_s DESC LIMIT 10").fetchall()
        c.close()
        return {"total_clips":total,"avg_score":round(float(avg),1),
                "top_niches":[{"niche":r["niche"],"count":r["cnt"],"avg_score":round(float(r["avg_s"]),1)} for r in top]}
    except Exception as e:
        return {"total_clips":0,"avg_score":0,"top_niches":[]}

@app.get("/doctor")
def doctor():
    import shutil as sh
    disk = sh.disk_usage(SHARED) if os.path.exists(SHARED) else sh.disk_usage("/")
    checks = {}
    try:
        import urllib.request
        req = urllib.request.Request(OLLAMA_URL.replace("/api/chat","/api/tags"), method="GET")
        with urllib.request.urlopen(req, timeout=int(os.getenv("HEALTH_TIMEOUT", "5"))) as r: checks["ollama"] = "ok"
    except Exception as e:
        log(f"Doctor ollama check failed: {e}", "DEBUG")
        checks["ollama"] = "unavailable"
    try:
        c = get_db(); c.execute("SELECT 1"); c.close(); checks["database"] = "ok"
    except Exception as e:
        log(f"Doctor database check failed: {e}", "DEBUG")
        checks["database"] = "error"
    checks["disk_free_gb"]  = round(disk.free/(1024**3),2)
    checks["shared_exists"] = os.path.exists(SHARED)
    return {"status":"ok" if checks.get("database")=="ok" else "degraded","checks":checks}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8002, workers=1)
