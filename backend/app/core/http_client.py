import httpx

_CLIENT: httpx.AsyncClient | None = None


def get_http_client() -> httpx.AsyncClient:
    """Return a shared pooled AsyncClient for outbound API calls.

    Reuses TCP/TLS connections across requests for lower latency and overhead.
    """
    global _CLIENT
    if _CLIENT is None or _CLIENT.is_closed:
        _CLIENT = httpx.AsyncClient(
            timeout=httpx.Timeout(30.0, connect=10.0),
            limits=httpx.Limits(max_connections=40, max_keepalive_connections=20),
            follow_redirects=False,
        )
    return _CLIENT


async def close_http_client() -> None:
    """Gracefully close the shared AsyncClient on application shutdown."""
    global _CLIENT
    if _CLIENT is not None and not _CLIENT.is_closed:
        await _CLIENT.aclose()
    _CLIENT = None
