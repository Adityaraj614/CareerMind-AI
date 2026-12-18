import logging


def configure_logging(level_name: str = "INFO") -> logging.Logger:
    """Configure application-wide logging once."""
    level = getattr(logging, (level_name or "INFO").upper(), logging.INFO)
    root_logger = logging.getLogger()
    if not root_logger.handlers:
        logging.basicConfig(
            level=level,
            format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        )
    else:
        root_logger.setLevel(level)
    return logging.getLogger("careermind")
