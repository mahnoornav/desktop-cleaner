import os
import secrets
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import files

TOKEN = os.environ["MUNCH_TOKEN"]
QUEUE = Path.home() / "Library/Application Support/com.mahnoornaveed.desktop-black-hole/queue.json"


def check_token(x_token: str = Header("")):
    if not secrets.compare_digest(x_token.encode(), TOKEN.encode()):
        raise HTTPException(401, "Bad token")


app = FastAPI(dependencies=[Depends(check_token)])
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:1420", "tauri://localhost"],
    allow_methods=["POST"],
    allow_headers=["content-type", "x-token"],
)


class PathArgs(BaseModel):
    path: str


class MoveArgs(BaseModel):
    source: str
    destFolder: str


class QueueArgs(BaseModel):
    json_text: str


@app.post("/inspect_path")
def inspect_path(a: PathArgs):
    return files.inspect(a.path)


@app.post("/move_item")
def move_item(a: MoveArgs):
    return files.move_into_folder(a.source, a.destFolder)


@app.post("/file_info")
def file_info(a: PathArgs):
    try:
        return files.file_info(a.path)
    except OSError as e:
        raise HTTPException(404, str(e))


@app.post("/save_queue")
def save_queue(a: QueueArgs):
    files.save_queue(QUEUE, a.json_text)


@app.post("/load_queue")
def load_queue():
    return files.load_queue(QUEUE)