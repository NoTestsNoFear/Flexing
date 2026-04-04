from fastapi import FastAPI

app = FastAPI(title="Agent Marketplace API", version="0.0.1")


@app.get("/health")
def health():
    return {"status": "ok"}
