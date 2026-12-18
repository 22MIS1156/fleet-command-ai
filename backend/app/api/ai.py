"""
Fleet Command AI - Google Gemini AI Assistant & Explanation Endpoints
"""
from typing import Dict, Any, List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.app.models.database import get_db
from backend.app.models.entities import AIConversation, AIMessage, AIInspectionExplanation, Inspection, Tyre, Bus
from backend.app.services.gemini_service import gemini_service

router = APIRouter(prefix="/ai", tags=["Gemini AI Assistant"])

class ChatRequest(BaseModel):
    query: str
    conversation_id: Optional[str] = None
    bus_id: Optional[str] = None
    tyre_id: Optional[str] = None
    tyre_position: Optional[str] = None
    inspection_id: Optional[str] = None
    context_data: Optional[Dict[str, Any]] = None

class ExplainInspectionRequest(BaseModel):
    inspection_id: Optional[str] = None
    inspection_data: Dict[str, Any]
    tyre_data: Optional[Dict[str, Any]] = None
    bus_data: Optional[Dict[str, Any]] = None

@router.get("/status")
def get_ai_status():
    """Returns whether Gemini API is active or running in grounded local expert engine mode."""
    is_live = gemini_service.is_configured()
    return {
        "gemini_api_configured": is_live,
        "model": gemini_service.model if is_live else "FleetCommand-GroundedExpertEngine",
        "mode": "LIVE_GOOGLE_GEMINI" if is_live else "GROUNDED_LOCAL_ASSISTANT",
        "description": "Live cloud Google Gemini assistant active" if is_live else "Operating in high-precision grounded expert mode. Provide GEMINI_API_KEY in .env to activate live Google Gemini API."
    }

@router.post("/explain-inspection")
def explain_inspection_endpoint(
    req: ExplainInspectionRequest,
    db: Session = Depends(get_db)
):
    """
    Generates an immediate, structured technical explanation of an inspection result.
    Caches the explanation in the database if inspection_id is supplied.
    """
    insp_data = req.inspection_data
    insp_id = req.inspection_id or insp_data.get("id") or insp_data.get("inspection_id")

    # If already cached in DB, return stored record
    if insp_id:
        existing = db.query(AIInspectionExplanation).filter(AIInspectionExplanation.inspection_id == insp_id).first()
        if existing:
            return {
                "inspection_id": existing.inspection_id,
                "model_used": existing.model_used,
                "is_live_gemini": existing.is_live_gemini,
                "full_text": existing.grounded_summary,
                "executive_summary": existing.cv_explanation,
                "tread_analysis": existing.tread_explanation,
                "predictive_risk": existing.risk_explanation,
                "action_recommendation": existing.recommendation_explanation,
                "cached": True
            }

    # Fetch tyre & bus data from database if not supplied
    tyre_data = req.tyre_data
    bus_data = req.bus_data

    bus_id = insp_data.get("bus_id")
    pos = insp_data.get("tyre_position")

    if bus_id and not bus_data:
        b = db.query(Bus).filter(Bus.id == bus_id).first()
        if b:
            bus_data = {"id": b.id, "bus_type": b.bus_type, "readiness_status": b.readiness_status}

    if bus_id and pos and not tyre_data:
        t = db.query(Tyre).filter(Tyre.bus_id == bus_id, Tyre.position == pos).first()
        if t:
            tyre_data = {
                "id": t.id,
                "serial_number": t.id,
                "brand": t.brand,
                "size": t.size,
                "condition": t.condition,
                "tread_depth_mm": t.tread_depth_mm,
                "burst_probability": t.burst_probability,
                "remaining_life_km": t.remaining_life_km,
                "health_class": t.health_class
            }

    # Generate explanation via Gemini service
    res = gemini_service.explain_inspection(
        inspection_data=insp_data,
        tyre_data=tyre_data,
        bus_data=bus_data
    )

    # Cache if inspection_id present
    if insp_id:
        try:
            explanation_rec = AIInspectionExplanation(
                id=f"AIEXP_{insp_id}",
                inspection_id=insp_id,
                bus_id=bus_id or "UNKNOWN",
                tyre_id=insp_data.get("tyre_id") or "UNKNOWN",
                cv_explanation=res["executive_summary"],
                tread_explanation=res["tread_analysis"],
                risk_explanation=res["predictive_risk"],
                recommendation_explanation=res["action_recommendation"],
                grounded_summary=res["full_text"],
                model_used=res["model_used"],
                is_live_gemini=res["is_live_gemini"]
            )
            db.add(explanation_rec)
            db.commit()
        except Exception:
            db.rollback()

    return res

@router.post("/chat")
def chat_endpoint(
    req: ChatRequest,
    db: Session = Depends(get_db)
):
    """
    Contextual conversational assistant endpoint for fleet operators, depot managers, and inspectors.
    Enforces conversation history and maintains active bus/tyre context.
    """
    conv_id = req.conversation_id
    conversation = None

    if conv_id:
        conversation = db.query(AIConversation).filter(AIConversation.id == conv_id).first()

    if not conversation:
        conv_id = f"CONV_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{req.bus_id or 'GEN'}"
        conversation = AIConversation(
            id=conv_id,
            bus_id=req.bus_id,
            tyre_id=req.tyre_id,
            inspection_id=req.inspection_id,
            title=f"Consultation: {req.bus_id or 'General'} • {req.tyre_position or 'Tyres'}"
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    # Build tyre context
    tyre_context = req.context_data or {}
    bus_id = req.bus_id or conversation.bus_id
    pos = req.tyre_position

    if bus_id and pos:
        t = db.query(Tyre).filter(Tyre.bus_id == bus_id, Tyre.position == pos).first()
        b = db.query(Bus).filter(Bus.id == bus_id).first()
        if t:
            tyre_context.setdefault("bus_id", bus_id)
            tyre_context.setdefault("position", pos)
            tyre_context.setdefault("serial_number", t.id)
            tyre_context.setdefault("condition", t.condition)
            tyre_context.setdefault("tread_depth_mm", t.tread_depth_mm)
            tyre_context.setdefault("burst_probability", t.burst_probability)
            tyre_context.setdefault("remaining_life_km", t.remaining_life_km)
        if b:
            tyre_context.setdefault("safety_hold", "SAFETY_HOLD" in b.readiness_status or "NOT READY" in b.readiness_status)
            tyre_context.setdefault("safety_hold_reason", b.safety_hold_reason)

    # Fetch recent history
    history = []
    past_messages = db.query(AIMessage).filter(AIMessage.conversation_id == conv_id).order_by(AIMessage.timestamp.asc()).all()
    for m in past_messages:
        history.append({"role": m.sender, "content": m.message_text})

    # Save user message
    user_msg = AIMessage(
        conversation_id=conv_id,
        sender="user",
        message_text=req.query,
        context_snapshot=tyre_context
    )
    db.add(user_msg)
    db.commit()

    # Generate assistant reply
    completion = gemini_service.chat_completion(
        query=req.query,
        tyre_context=tyre_context,
        conversation_history=history
    )

    # Save assistant message
    asst_msg = AIMessage(
        conversation_id=conv_id,
        sender="assistant",
        message_text=completion["reply"],
        context_snapshot=completion.get("context_used")
    )
    db.add(asst_msg)
    conversation.updated_at = datetime.utcnow()
    db.commit()

    return {
        "conversation_id": conv_id,
        "reply": completion["reply"],
        "is_live_gemini": completion["is_live_gemini"],
        "model_used": completion["model_used"],
        "context_used": completion["context_used"]
    }

@router.get("/conversations")
def list_conversations(
    bus_id: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Retrieves list of previous AI consultations."""
    query = db.query(AIConversation)
    if bus_id:
        query = query.filter(AIConversation.bus_id == bus_id)
    convs = query.order_by(AIConversation.updated_at.desc()).limit(25).all()

    return [
        {
            "id": c.id,
            "title": c.title,
            "bus_id": c.bus_id,
            "tyre_id": c.tyre_id,
            "created_at": c.created_at.isoformat(),
            "updated_at": c.updated_at.isoformat() if c.updated_at else None,
            "messages_count": len(c.messages)
        }
        for c in convs
    ]

@router.get("/conversations/{conversation_id}")
def get_conversation_history(
    conversation_id: str,
    db: Session = Depends(get_db)
):
    """Retrieves full message history for a consultation."""
    conv = db.query(AIConversation).filter(AIConversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    messages = db.query(AIMessage).filter(AIMessage.conversation_id == conversation_id).order_by(AIMessage.timestamp.asc()).all()

    return {
        "conversation_id": conv.id,
        "title": conv.title,
        "bus_id": conv.bus_id,
        "tyre_id": conv.tyre_id,
        "created_at": conv.created_at.isoformat(),
        "messages": [
            {
                "id": m.id,
                "sender": m.sender,
                "text": m.message_text,
                "timestamp": m.timestamp.isoformat(),
                "context_snapshot": m.context_snapshot
            }
            for m in messages
        ]
    }
