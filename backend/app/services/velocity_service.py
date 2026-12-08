import time
import threading
from collections import deque
from typing import Dict, Deque


class VelocityTrackerService:
    """
    Real-time sliding-window velocity tracker per agent.
    Tracks request timestamps within a configurable window (default 60s)
    to detect burst / infinite-loop execution spikes.
    """

    def __init__(self, default_window_seconds: int = 60):
        self.default_window_seconds = default_window_seconds
        self._windows: Dict[str, Deque[float]] = {}
        self._lock = threading.Lock()

    def _prune(self, dq: Deque[float], cutoff: float) -> None:
        while dq and dq[0] < cutoff:
            dq.popleft()

    def record_and_get_velocity(self, agent_id: str, window_seconds: int = None) -> int:
        """Record an incoming action timestamp and return current sliding-window count."""
        win = window_seconds or self.default_window_seconds
        now = time.time()
        cutoff = now - win
        with self._lock:
            dq = self._windows.setdefault(agent_id, deque())
            self._prune(dq, cutoff)
            dq.append(now)
            return len(dq)

    def get_velocity(self, agent_id: str, window_seconds: int = None) -> int:
        """Return current sliding-window count without recording a new event."""
        win = window_seconds or self.default_window_seconds
        cutoff = time.time() - win
        with self._lock:
            dq = self._windows.get(agent_id)
            if not dq:
                return 0
            self._prune(dq, cutoff)
            return len(dq)

    def reset(self, agent_id: str = None) -> None:
        with self._lock:
            if agent_id:
                self._windows.pop(agent_id, None)
            else:
                self._windows.clear()


velocity_service = VelocityTrackerService()
