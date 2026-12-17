import files


def test_inspect(tmp_path):
    (tmp_path / "a.txt").write_text("hi")
    (tmp_path / "Project.zip").mkdir()
    assert files.inspect(str(tmp_path / "a.txt")) == "file"
    assert files.inspect(str(tmp_path / "Project.zip")) == "folder"
    assert files.inspect(str(tmp_path / "nope")) == "missing"


def test_move_never_overwrites(tmp_path):
    src = tmp_path / "a.txt"
    src.write_text("new")
    docs = tmp_path / "Docs"
    assert files.move_into_folder(str(src), str(docs))["status"] == "moved"
    src.write_text("newer")
    assert files.move_into_folder(str(src), str(docs))["status"] == "exists"
    assert (docs / "a.txt").read_text() == "new"
    assert src.read_text() == "newer"


def test_move_edge_cases(tmp_path):
    folder = tmp_path / "Stuff"
    folder.mkdir()
    assert files.move_into_folder(str(folder), str(folder / "Sub"))["status"] == "failed"
    assert files.move_into_folder(str(folder), str(tmp_path))["status"] == "already-there"
    assert files.move_into_folder(str(tmp_path / "ghost"), str(folder))["status"] == "failed"


def test_queue_roundtrip(tmp_path):
    q = tmp_path / "queue.json"
    assert files.load_queue(q) is None
    files.save_queue(q, "old")
    files.save_queue(q, "new")
    assert files.load_queue(q) == "new"
    assert list(tmp_path.iterdir()) == [q]