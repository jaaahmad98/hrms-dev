try:
    from .celery import app as celery_app  # noqa: F401
    __all__ = ("celery_app",)
except ImportError:
    # Celery is optional in dev; skip wiring if it's not installed yet.
    pass
