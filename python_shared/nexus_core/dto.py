from pydantic import BaseModel, Field
from typing import List, Optional, Literal

class MissionBrief(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    url: str = Field(..., description="URL of the video to process")
    niche: str = Field(..., description="Target niche for the video")
    count: int = Field(..., ge=1, le=10, description="Number of clips to generate")
    duration_sec: int = Field(..., ge=15, le=180, description="Target duration in seconds")

class ExecutionPlan(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    ratio: Literal["9:16", "1:1", "16:9"] = "9:16"
    subtitles: bool = True
    music: bool = False
    style: str = "viral"

class MissionExecutionDto(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    execution_id: str
    brief: MissionBrief
    plan: ExecutionPlan
