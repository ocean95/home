from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
PostBody = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
CommentBody = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class PostIn(BaseModel):
    title: Title
    body: PostBody
    spot_id: int | None = Field(None, gt=0)


class CommentIn(BaseModel):
    body: CommentBody
