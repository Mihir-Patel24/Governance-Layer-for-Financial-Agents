import hashlib
import hmac
import os
from typing import Optional, Tuple
from app.schemas.action import ActionRequest


class SecurityService:
    """
    Phase 3 Financial Security:
    - Agent Authentication (API token verification)
    - Request-Bound Authorization (HMAC-SHA256 signature bound to agent_id, action_type, amount, idempotency_key)
    """

    def __init__(self):
        self._master_secret = os.getenv("AGENT_MASTER_SECRET", "sentinelai-dev-master-secret").encode("utf-8")
        self.strict_auth = os.getenv("STRICT_AGENT_AUTH", "false").lower() == "true"

    def derive_agent_secret(self, agent_id: str) -> str:
        return hmac.new(self._master_secret, agent_id.encode("utf-8"), hashlib.sha256).hexdigest()

    def sign_request(
        self,
        agent_id: str,
        action_type: str,
        amount: float,
        idempotency_key: Optional[str] = None,
    ) -> str:
        """Compute request-bound HMAC-SHA256 signature."""
        secret = self.derive_agent_secret(agent_id).encode("utf-8")
        canonical = f"{agent_id}|{action_type}|{amount:.2f}|{idempotency_key or ''}"
        return hmac.new(secret, canonical.encode("utf-8"), hashlib.sha256).hexdigest()

    def verify_request_auth(self, req: ActionRequest) -> Tuple[bool, str]:
        """
        Verify agent authentication token and/or request-bound HMAC signature.
        In strict mode (STRICT_AGENT_AUTH=true), both token and signature are mandatory.
        In default dev mode, any provided token/signature is strictly verified.
        """
        expected_token = self.derive_agent_secret(req.agent_id)
        expected_sig = self.sign_request(req.agent_id, req.action_type, req.amount, req.idempotency_key)

        if self.strict_auth:
            if not req.auth_token or not hmac.compare_digest(req.auth_token, expected_token):
                return False, "Agent authentication failed: missing or invalid auth_token."
            if not req.request_signature or not hmac.compare_digest(req.request_signature, expected_sig):
                return False, "Request-bound authorization failed: invalid HMAC signature."
            return True, "Strict agent auth & request signature verified."

        if req.auth_token is not None and not hmac.compare_digest(req.auth_token, expected_token):
            return False, "Agent authentication failed: invalid auth_token."

        if req.request_signature is not None and not hmac.compare_digest(req.request_signature, expected_sig):
            return False, "Request-bound authorization failed: request_signature mismatch (possible tampering)."

        return True, "Agent authorization checks passed."


security_service = SecurityService()
