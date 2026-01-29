from fastapi import FastAPI

from app.domains.users.router import router as users_router

app = FastAPI(
    title="LMS Backend API",
    version="0.1.0",
)

app.include_router(users_router)


@app.get("/health", tags=["health"])
def health_check():
    return {"status": "ok"}
