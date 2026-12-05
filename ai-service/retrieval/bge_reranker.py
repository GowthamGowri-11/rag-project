import logging
import math
from typing import Any

logger = logging.getLogger(__name__)

class BGERerankerService:
    """Service interface for BAAI/bge-reranker-v2-m3.
    Re-scores candidate chunks against the user query to provide fine-grained relevance.
    """

    def __init__(self, model_name: str = "BAAI/bge-reranker-v2-m3", device: str = "cpu"):
        self.model_name = model_name
        self.device = device
        self._reranker = None
        self._is_native_loaded = False
        self._init_model()

    def _init_model(self):
        try:
            from FlagEmbedding import FlagReranker
            logger.info(f"Loading native BGE Reranker '{self.model_name}' on {self.device}...")
            self._reranker = FlagReranker(self.model_name, use_fp16=(self.device != 'cpu'))
            self._is_native_loaded = True
            logger.info("Native BGE Reranker loaded successfully.")
        except Exception as e:  # noqa: BLE001
            logger.warning(
                f"Native BGE Reranker not loaded ({e!s}). "
                "Operating in semantic cross-encoder fallback mode (scaffold-ready)."
            )
            self._is_native_loaded = False

    def rerank(self, query: str, candidates: list[dict[str, Any]], top_n: int = 5) -> list[dict[str, Any]]:
        """
        Reranks a list of candidate chunks (typically top 10-15) using the transformer reranker.
        Attaches 'rerank_score' to each chunk and returns the top_n results.
        """
        if not candidates:
            return []

        eval_candidates = candidates[:6] if self.device == "cpu" else candidates[:15]

        if self._is_native_loaded and self._reranker:
            try:
                pairs = [[query, c["text"]] for c in eval_candidates]
                try:
                    scores = self._reranker.compute_score(pairs, max_length=160)
                except TypeError:
                    scores = self._reranker.compute_score(pairs)

                for idx, c in enumerate(eval_candidates):
                    raw_score = scores[idx] if isinstance(scores, list) else scores
                    sigmoid_score = 1.0 / (1.0 + math.exp(-raw_score))
                    c["rerank_score"] = round(sigmoid_score, 4)

                eval_candidates.sort(key=lambda x: max(float(x.get("retrieval_score", 0.0)), float(x.get("rerank_score", 0.0))), reverse=True)
                return eval_candidates[:top_n]
            except Exception as e:
                logger.error(f"Native BGE Reranker scoring failed: {e}. Using retrieval score fallback.")

        # Heuristic fallback: use retrieval_score as rerank proxy
        logger.warning("BGE Reranker not loaded. Using retrieval_score as rerank proxy.")
        query_lower = query.lower()
        query_words = set(query_lower.split())
        for c in eval_candidates:
            text_lower = c.get("text", "").lower()
            text_words = set(text_lower.split())
            overlap = len(query_words & text_words) / max(len(query_words), 1)
            retrieval_score = float(c.get("retrieval_score", 0.0))
            c["rerank_score"] = round(min(retrieval_score * 0.8 + overlap * 0.5, 1.0), 4)

        eval_candidates.sort(key=lambda x: max(float(x.get("retrieval_score", 0.0)), float(x.get("rerank_score", 0.0))), reverse=True)
        return eval_candidates[:top_n]
