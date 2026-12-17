# Desktop Cleaner

![Tests](https://github.com/mahnoornav/desktop-cleaner/actions/workflows/test.yml/badge.svg)

A drag-and-drop desktop widget that collects files and tidies them into
category folders, with a review step before anything moves.

## Run in development
Put the same token in both places.

    echo "VITE_MUNCH_TOKEN=pick-a-long-random-string" > .env.local
    cd backend && python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
    MUNCH_TOKEN=pick-a-long-random-string uvicorn main:app --port 8765

In a second terminal: `npm run tauri dev`
