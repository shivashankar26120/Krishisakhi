"""
POST /api/chat/query

Runs the full NLP/RAG pipeline on a farmer question and returns
the generated answer with retrieval metadata.

GET /api/chat/status — reports component readiness.
"""
from __future__ import annotations

import logging
import threading

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.schemas.chat import ChatRequest, ChatResponse
from app.services import nlp_service

logger = logging.getLogger(__name__)
# The cached models and the seek/read handle are shared by all requests.
_pipeline_lock = threading.Lock()
router = APIRouter(prefix="/chat", tags=["NLP / RAG"])


@router.post(
    "/query",
    response_model=ChatResponse,
    summary="Ask a farmer question",
    description=(
        "Send a natural-language agricultural question (English or Kannada). "
        "The RAG pipeline retrieves relevant knowledge-base records and generates "
        "a grounded, farmer-friendly answer using a configured LLM or a matching knowledge-base answer."
    ),
)
def chat_query(
    request: ChatRequest,
    settings: Settings = Depends(get_settings),
) -> ChatResponse:

    try:
        with _pipeline_lock:
            # Gemini mode defers heavy startup until a fallback is actually needed.
            nlp_service.initialize(settings)
            result = nlp_service.run_pipeline(
                question=request.question,
                settings=settings,
                top_k=request.top_k,
                translate_from_kannada=request.translate_from_kannada,
            )
    except RuntimeError as exc:
        logger.error("NLP service error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )

    return ChatResponse(
        question=result["question"],
        working_question_en=result["working_question_en"],
        answer=result["answer"],
        refused=result["refused"],
        translation_used=result["translation_used"],
        retrieved_records=result["retrieved_records"],
        timings=result["timings"],
    )


@router.get(
    "/status",
    summary="NLP component readiness",
    description="Reports which NLP components (KB, FAISS, LLM, translation) are loaded.",
)
async def chat_status() -> dict:
    return nlp_service.get_status()
