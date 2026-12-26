from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

MAX_FOLDER_NAME_LENGTH = 50


class SharedFolderRequest(BaseModel):
    name: str = Field(min_length=1, max_length=MAX_FOLDER_NAME_LENGTH)

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, v):
        return v.strip() if isinstance(v, str) else v


class SharedFolderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class MoveFilesRequest(BaseModel):
    file_ids: list[int] = Field(min_length=1)
    folder_id: Optional[int] = None  # None = 미분류


class SharedFileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    folder_id: Optional[int] = None
    original_filename: str
    file_size: int
    description: Optional[str] = None
    created_at: datetime
