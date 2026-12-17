import os
from pathlib import Path


def inspect(path: str) -> str:
    try:
        os.stat(path)
    except FileNotFoundError:
        return "missing"
    except OSError:
        return "unreadable"
    if os.path.isdir(path):
        return "folder"
    return "file" if os.path.isfile(path) else "other"


def move_into_folder(source: str, dest_folder: str) -> dict:
    src, folder = Path(source), Path(dest_folder)
    if not src.name:
        return {"status": "failed", "reason": "That path has no file name."}
    if not os.path.lexists(src):
        return {"status": "failed", "reason": "The item no longer exists at its original location."}
    dest = folder / src.name
    if dest == src:
        return {"status": "already-there"}
    if folder.is_relative_to(src):
        return {"status": "failed", "reason": "A folder can't be moved into itself."}
    try:
        folder.mkdir(parents=True, exist_ok=True)
        # rename would silently replace a file, so check first
        if os.path.lexists(dest):
            return {"status": "exists", "to": str(dest)}
        os.rename(src, dest)
    except OSError as e:
        return {"status": "failed", "reason": f"Couldn't move the item: {e}"}
    return {"status": "moved", "to": str(dest)}


def file_info(path: str) -> dict:
    meta = os.stat(path)
    return {
        "modified": int(meta.st_mtime * 1000),
        "size": meta.st_size if os.path.isfile(path) else None,
    }


def save_queue(file: Path, text: str) -> None:
    file.parent.mkdir(parents=True, exist_ok=True)
    tmp = file.with_name(file.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, file)


def load_queue(file: Path) -> str | None:
    try:
        return file.read_text(encoding="utf-8")
    except FileNotFoundError:
        return None