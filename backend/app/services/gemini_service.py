"""
Fleet Command AI - Google Gemini AI Assistant & Explanation Service
Provides grounded conversational assistance, technical ML/CV explanation,
and context-aware inspection reporting.
"""
import os
import json
import logging
from typing import Dict, Any, List, Optional
import requests

from backend.app.core.config import settings

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are Fleet Command AI Assistant, an expert heavy commercial vehicle tyre safety engineer, tribology specialist, and predictive fleet maintenance consultant.

Strict Operational Governance Rules:
1. Grounding: Rely strictly on the structured inspection results, measured tread depths, and ML predictions provided in the prompt.
2. Never Fabricate: Never invent tyre pressure, temperatures, tread depths, remaining kilometers, or defect categories that are not in the provided telemetry.
3. No Overriding: Never modify or silently override the Computer Vision classification or the Pre-Departure Safety Gate verdict. If the bus has an active SAFETY HOLD or DISPATCH BLOCKED, you MUST strictly reinforce the safety hold. Under no circumstances should you advise that a defective tyre is safe for travel.
4. Professional Demarcation: Clearly state that your explanations assist technical decision-making but do not replace certified physical torque/gauge sign-off by an authorized technician.
5. Clarity: Use clear, professional, understandable language suitable for depot superintendents, maintenance technicians, and fleet dispatch managers.
6. Context: Answer questions specifically about the active bus and wheel position identified in the context.
"""

class GeminiService:
    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY", settings.GEMINI_API_KEY).strip()
        self.model = os.getenv("GEMINI_MODEL", settings.GEMINI_MODEL).strip() or "gemini-flash-latest"
        self.base_url = "https://generativelanguage.googleapis.com/v1beta/models"

    def is_configured(self) -> bool:
        """Returns True if a non-empty Gemini API key is configured."""
        self.api_key = os.getenv("GEMINI_API_KEY", settings.GEMINI_API_KEY).strip()
        return bool(self.api_key and len(self.api_key) > 10)

    def _call_gemini_api(self, prompt: str, system_instruction: str = SYSTEM_PROMPT) -> Optional[str]:
        """Calls Google Gemini REST API using requests with timeout and error handling."""
        if not self.is_configured():
            return None

        url = f"{self.base_url}/{self.model}:generateContent?key={self.api_key}"
        payload = {
            "contents": [
                {
                    "parts": [{"text": prompt}]
                }
            ],
            "systemInstruction": {
                "parts": [{"text": system_instruction}]
            },
            "generationConfig": {
                "temperature": 0.2,
                "topP": 0.95,
                "maxOutputTokens": 1024
            }
        }

        try:
            resp = requests.post(
                url,
                headers={"Content-Type": "application/json"},
                json=payload,
                timeout=30.0
            )
            if resp.status_code == 200:
                data = resp.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts:
                        return parts[0].get("text", "").strip()
            else:
                logger.warning(f"Gemini API returned HTTP {resp.status_code}: {resp.text}")
        except Exception as e:
            logger.warning(f"Gemini API invocation failed: {str(e)}")

        return None

    def explain_inspection(
        self,
        inspection_data: Dict[str, Any],
        tyre_data: Optional[Dict[str, Any]] = None,
        bus_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Generates a structured, human-readable technical explanation immediately after inspection.
        Uses live Gemini if configured, or the grounded rule-based fleet engineering expert engine.
        """
        classification = inspection_data.get("classification", "NEEDS_MANUAL_INSPECTION")
        conf = inspection_data.get("confidence", 0.0)
        tread_depth = inspection_data.get("tread_depth_mm") or inspection_data.get("measured_tread_depth_mm")
        inner_depth = inspection_data.get("inner_tread_depth_mm")
        outer_depth = inspection_data.get("outer_tread_depth_mm")
        centre_depth = inspection_data.get("centre_tread_depth_mm")
        asymmetry = inspection_data.get("inner_outer_asymmetry_mm")
        uneven_idx = inspection_data.get("uneven_wear_index")
        status_label = inspection_data.get("status_label", "REQUIRES INSPECTION")
        bus_id = inspection_data.get("bus_id", "Unknown Bus")
        pos = inspection_data.get("tyre_position", "Unknown Position")
        
        # Telemetry / Predictions if present
        burst_prob = tyre_data.get("burst_probability") if tyre_data else None
        rul_km = tyre_data.get("remaining_life_km") if tyre_data else None
        health_class = tyre_data.get("health_class") if tyre_data else None

        # Build prompt for Gemini
        prompt = f"""
Please generate an official, structured engineering explanation for the following bus tyre inspection:

BUS IDENTIFIER: {bus_id}
WHEEL POSITION: {pos}
COMPUTER VISION CLASSIFICATION: {classification} (Confidence: {conf*100:.1f}%)
STATUS LABEL: {status_label}

MEASURED TREAD METRICS:
- Overall Tread Depth: {tread_depth if tread_depth is not None else 'Uncalibrated / Gauge not entered'} mm
- Inner Rib: {inner_depth if inner_depth is not None else 'N/A'} mm
- Centre Rib: {centre_depth if centre_depth is not None else 'N/A'} mm
- Outer Rib: {outer_depth if outer_depth is not None else 'N/A'} mm
- Inner/Outer Asymmetry: {asymmetry if asymmetry is not None else 'N/A'} mm
- Uneven Wear Index: {uneven_idx if uneven_idx is not None else 'N/A'}

PREDICTIVE ML TELEMETRY:
- Tyre Health Classification: {health_class or 'Pending evaluation'}
- Burst/Blowout Risk Probability: {f'{burst_prob*100:.1f}%' if burst_prob is not None else 'Pending evaluation'}
- Estimated Remaining Useful Life: {f'{rul_km:,.0f} km' if rul_km is not None else 'Pending evaluation'}

Format your explanation in 4 clear sections:
1. Executive Assessment
2. Tread & Wear Pattern Analysis
3. Predictive Risk & Remaining Life
4. Prescribed Maintenance Actions & Dispatch Safety Decision
"""

        gemini_text = self._call_gemini_api(prompt)
        is_live = bool(gemini_text)

        if not gemini_text:
            # Fallback to Grounded Deterministic Fleet Engineering Rules
            gemini_text = self._generate_grounded_fallback_explanation(
                classification=classification,
                confidence=conf,
                tread_depth=tread_depth,
                inner=inner_depth,
                outer=outer_depth,
                centre=centre_depth,
                asymmetry=asymmetry,
                uneven_index=uneven_idx,
                burst_prob=burst_prob,
                rul_km=rul_km,
                bus_id=bus_id,
                position=pos
            )

        # Break down into modular sections for UI display
        parsed_sections = self._parse_explanation_sections(gemini_text, classification, tread_depth, asymmetry)

        return {
            "model_used": self.model if is_live else "FleetCommand-GroundedExpertEngine (Gemini Ready)",
            "is_live_gemini": is_live,
            "full_text": gemini_text,
            "executive_summary": parsed_sections["executive_summary"],
            "tread_analysis": parsed_sections["tread_analysis"],
            "predictive_risk": parsed_sections["predictive_risk"],
            "action_recommendation": parsed_sections["action_recommendation"],
            "safety_verdict": "SAFETY_HOLD_REQUIRED" if classification == "DEFECTIVE" or (tread_depth and tread_depth < 3.0) or (burst_prob and burst_prob > 0.4) else "AUTHORIZED_FOR_SERVICE"
        }

    def _generate_grounded_fallback_explanation(
        self,
        classification: str,
        confidence: float,
        tread_depth: Optional[float],
        inner: Optional[float],
        outer: Optional[float],
        centre: Optional[float],
        asymmetry: Optional[float],
        uneven_index: Optional[float],
        burst_prob: Optional[float],
        rul_km: Optional[float],
        bus_id: str,
        position: str
    ) -> str:
        """Deterministic, grounded rule-based technical explanation strictly adhering to domain logic."""
        sections = []

        # 1. Executive Assessment
        if classification == "DEFECTIVE":
            sections.append(
                f"### 1. Executive Assessment\n"
                f"The Computer Vision inspection for bus **{bus_id}** at position **{position}** detected visible structural damage "
                f"with a model confidence of **{confidence*100:.1f}%**. The tyre exhibits surface/sidewall damage patterns that compromise "
                f"casing integrity under dynamic highway loads. A pre-departure **SAFETY HOLD** is enforced."
            )
        elif classification == "GOOD":
            sections.append(
                f"### 1. Executive Assessment\n"
                f"The optical surface inspection for bus **{bus_id}** at position **{position}** shows no visible surface fractures, "
                f"bulges, or carcass cracks (Confidence: **{confidence*100:.1f}%**). The casing appears structurally intact for service."
            )
        else:
            sections.append(
                f"### 1. Executive Assessment\n"
                f"The optical inspection model returned an ambiguous classification (Confidence: **{confidence*100:.1f}%**). "
                f"Image sharpness, illumination, or road debris prevents automated sign-off. A physical inspection is mandatory before departure."
            )

        # 2. Tread & Wear Pattern Analysis
        if tread_depth is not None:
            tread_desc = f"The physical tread depth is measured at **{tread_depth:.2f} mm**."
            if tread_depth < 1.6:
                tread_desc += " **CRITICAL WARNING:** This is below the statutory legal safety floor (1.6 mm)."
            elif tread_depth < 3.0:
                tread_desc += " This is below the fleet maintenance threshold (3.0 mm), indicating impending end-of-life."
            else:
                tread_desc += " Tread remaining is above the fleet safety threshold."

            if asymmetry is not None and asymmetry > 1.5:
                tread_desc += (
                    f" Noticeable inner/outer asymmetry of **{asymmetry:.2f} mm** detected "
                    f"(Inner: {inner:.1f}mm vs Outer: {outer:.1f}mm). Uneven Wear Index: **{uneven_index:.2f}**. "
                    f"This differential wear pattern strongly indicates camber or toe misalignment, or suspension bushing deflection."
                )
            elif asymmetry is not None:
                tread_desc += f" Cross-rib asymmetry is nominal at **{asymmetry:.2f} mm**, demonstrating uniform contact patch distribution."

            sections.append(f"### 2. Tread & Wear Pattern Analysis\n{tread_desc}")
        else:
            sections.append(
                "### 2. Tread & Wear Pattern Analysis\n"
                "Physical tread depth cannot be reliably estimated from an uncalibrated 2D RGB photograph. "
                "Please perform a digital depth gauge measurement across inner, centre, and outer grooves."
            )

        # 3. Predictive Risk & Remaining Life
        risk_desc = []
        if burst_prob is not None:
            if burst_prob > 0.4:
                risk_desc.append(
                    f"Thermal burst probability is **HIGH ({burst_prob*100:.1f}%)**. "
                    f"Under-inflation or excessive cyclic flexing under highway speeds poses an acute blowout risk."
                )
            else:
                risk_desc.append(f"Predicted burst probability is nominal at **{burst_prob*100:.1f}%**.")

        if rul_km is not None:
            if rul_km < 3000:
                risk_desc.append(
                    f"Remaining Useful Life is critically limited at approximately **{rul_km:,.0f} km**. "
                    f"Tyre life will expire during long-haul inter-city routes."
                )
            else:
                risk_desc.append(f"Estimated Useful Life is **{rul_km:,.0f} km** under nominal operating parameters.")

        if not risk_desc:
            risk_desc.append("Telemetry inputs for pressure, operating temperature, and axle load required for full ML risk estimation.")

        sections.append("### 3. Predictive Risk & Remaining Life\n" + " ".join(risk_desc))

        # 4. Prescribed Actions
        if classification == "DEFECTIVE" or (tread_depth and tread_depth < 3.0) or (burst_prob and burst_prob > 0.4):
            sections.append(
                "### 4. Prescribed Maintenance Actions & Dispatch Safety Decision\n"
                "- **DISPATCH DECISION:** ⛔ **NOT READY FOR DEPARTURE (SAFETY HOLD ACTIVE)**\n"
                "- **Action 1:** Do not release bus for route service.\n"
                "- **Action 2:** Initiate an Inter-Depot Replacement Requisition immediately via the Fleet Operations Hub.\n"
                "- **Action 3:** Check alignment on axle if asymmetry exceeds 1.5 mm before mounting replacement tyre."
            )
        else:
            sections.append(
                "### 4. Prescribed Maintenance Actions & Dispatch Safety Decision\n"
                "- **DISPATCH DECISION:** ✅ **ROADWORTHY FOR DISPATCH REVIEW**\n"
                "- **Action 1:** Verify cold inflation pressure (125 PSI) before highway transit.\n"
                "- **Action 2:** Schedule next periodic inspection in 5,000 km."
            )

        return "\n\n".join(sections)

    def _parse_explanation_sections(
        self,
        text: str,
        classification: str,
        tread_depth: Optional[float],
        asymmetry: Optional[float]
    ) -> Dict[str, str]:
        """Parses generated text into clean components for UI rendering."""
        lines = text.split("\n")
        exec_lines, tread_lines, risk_lines, action_lines = [], [], [], []
        current = "exec"

        for line in lines:
            lower = line.lower()
            if "tread" in lower and ("wear" in lower or "analysis" in lower or "2." in lower):
                current = "tread"
            elif "predictive" in lower or "risk" in lower or "3." in lower:
                current = "risk"
            elif "action" in lower or "prescribed" in lower or "decision" in lower or "4." in lower:
                current = "action"
            elif "1." in lower or "executive" in lower:
                current = "exec"
            else:
                if current == "exec":
                    exec_lines.append(line)
                elif current == "tread":
                    tread_lines.append(line)
                elif current == "risk":
                    risk_lines.append(line)
                elif current == "action":
                    action_lines.append(line)

        return {
            "executive_summary": "\n".join(exec_lines).strip() or "Surface inspection completed.",
            "tread_analysis": "\n".join(tread_lines).strip() or "Tread analysis recorded.",
            "predictive_risk": "\n".join(risk_lines).strip() or "Predictive telemetry analyzed.",
            "action_recommendation": "\n".join(action_lines).strip() or "Verify physical condition prior to dispatch."
        }

    def chat_completion(
        self,
        query: str,
        tyre_context: Dict[str, Any],
        conversation_history: List[Dict[str, str]]
    ) -> Dict[str, Any]:
        """
        Answers follow-up doubts with strict grounding in the selected tyre context.
        """
        bus_id = tyre_context.get("bus_id", "Current Bus")
        pos = tyre_context.get("position", "Selected Wheel Position")
        serial = tyre_context.get("serial_number", "Unknown Serial")
        condition = tyre_context.get("condition", "UNKNOWN")
        tread = tyre_context.get("tread_depth_mm")
        asymmetry = tyre_context.get("inner_outer_asymmetry_mm")
        burst_risk = tyre_context.get("burst_risk")
        burst_prob = tyre_context.get("burst_probability")
        rul_km = tyre_context.get("remaining_life_km")
        safety_hold = tyre_context.get("safety_hold", False)
        hold_reason = tyre_context.get("safety_hold_reason", "")

        context_prompt = f"""
CURRENT ACTIVE TYRE & VEHICLE CONTEXT:
- Bus Identifier: {bus_id}
- Wheel Position: {pos}
- Serial Number: {serial}
- Condition Status: {condition}
- Measured Tread Depth: {f'{tread} mm' if tread is not None else 'Uncalibrated'}
- Inner/Outer Asymmetry: {f'{asymmetry} mm' if asymmetry is not None else 'N/A'}
- Burst Risk Probability: {f'{burst_prob*100:.1f}%' if burst_prob is not None else 'N/A'}
- Estimated Remaining Useful Life (RUL): {f'{rul_km:,.0f} km' if rul_km is not None else 'N/A'}
- Pre-Departure Safety Hold Active: {safety_hold}
- Safety Hold Reason: {hold_reason or 'None'}

RECENT CONVERSATION HISTORY:
"""
        for msg in conversation_history[-6:]:
            role = "User" if msg.get("role") == "user" else "Assistant"
            context_prompt += f"{role}: {msg.get('content', '')}\n"

        context_prompt += f"\nUser Question: {query}\n\nProvide a direct, grounded, helpful answer based on this exact tyre's data."

        gemini_reply = self._call_gemini_api(context_prompt)
        is_live = bool(gemini_reply)

        if not gemini_reply:
            gemini_reply = self._answer_doubt_grounded(query, tyre_context)

        return {
            "reply": gemini_reply,
            "is_live_gemini": is_live,
            "model_used": self.model if is_live else "FleetCommand-GroundedExpertEngine",
            "context_used": {
                "bus_id": bus_id,
                "position": pos,
                "tread_depth_mm": tread,
                "condition": condition,
                "safety_hold": safety_hold
            }
        }

    def _answer_doubt_grounded(self, query: str, context: Dict[str, Any]) -> str:
        """Domain-expert grounded fallback answering common user doubts about tyres."""
        q = query.lower()
        tread = context.get("tread_depth_mm")
        asymmetry = context.get("inner_outer_asymmetry_mm")
        rul = context.get("remaining_life_km")
        condition = context.get("condition", "GOOD")
        bus_id = context.get("bus_id", "this bus")
        pos = context.get("position", "this wheel")
        safety_hold = context.get("safety_hold", False)

        # 1. Journey clearance questions ("can I travel 300 km?", "suitable for trip?")
        if any(w in q for w in ["travel", "journey", "trip", "suitable", "ready", "tomorrow", "use this tyre"]):
            if safety_hold or condition == "DEFECTIVE" or (tread is not None and tread < 3.0):
                return (
                    f"⛔ **Dispatch Blocked:** I cannot recommend using this tyre ({pos} on {bus_id}) for any upcoming journey. "
                    f"The system has placed this vehicle on an active **Safety Hold** because the tyre is flagged as {condition} "
                    f"and measured tread depth is {f'{tread} mm' if tread else 'severely worn'}. "
                    f"Operating on highway routes at speed under load creates an extreme blowout risk. "
                    f"Please initiate an inter-depot replacement through Fleet Command AI and have a technician replace the wheel."
                )
            if rul is not None and rul < 1000:
                return (
                    f"⚠️ **Caution:** While no acute structural damage is detected, this tyre only has approximately **{rul:,.0f} km** "
                    f"of remaining life before reaching the maintenance limit. We recommend replacing it before journeys exceeding 500 km."
                )
            return (
                f"✅ Based on current inspection telemetry, this tyre ({pos}) is in **{condition}** condition with "
                f"**{f'{tread} mm' if tread else 'nominal'}** tread remaining and an estimated RUL of **{f'{rul:,.0f} km' if rul else 'sufficient distance'}**. "
                f"Always verify cold pressure before departure."
            )

        # 2. Asymmetry and uneven wear questions
        if any(w in q for w in ["asymmetry", "inner side", "outer side", "wearing faster", "shoulder", "uneven wear", "alignment"]):
            asym_str = f"**{asymmetry:.2f} mm**" if asymmetry is not None else "significant"
            return (
                f"Inner/outer asymmetry (currently {asym_str} on {pos}) measures the differential wear between the inner and outer tread ribs. "
                f"When one shoulder wears faster than the other, it typically indicates:\n"
                f"1. **Camber Angle Error:** Negative camber causes excessive inner wear; positive camber causes outer wear.\n"
                f"2. **Toe Misalignment:** Incorrect toe-out accelerates inner edge feathering.\n"
                f"3. **Suspension Bushing Deflection:** Worn kingpins or torque rod bushings alter wheel contact geometry under dynamic load.\n"
                f"We recommend scheduling a digital axle laser alignment check before mounting a new replacement tyre."
            )

        # 3. Tread depth meaning questions
        if "tread depth" in q or "mm" in q:
            val_str = f"**{tread} mm**" if tread is not None else "measured depth"
            return (
                f"Tread depth represents the depth of the circumferential grooves that disperse water, provide traction, and dissipate heat. "
                f"For heavy commercial bus radials (295/80 R22.5):\n"
                f"- **New Tyre:** ~14.0 to 16.0 mm\n"
                f"- **Fleet Preventive Maintenance Cutoff:** 3.0 mm (replace before high-speed long-distance service)\n"
                f"- **Statutory Legal Minimum:** 1.6 mm (strictly illegal and unsafe below this)\n"
                f"Your active tyre at {pos} measures {val_str}."
            )

        # 4. Defective / why classified questions
        if "defective" in q or "why" in q and "classified" in q:
            return (
                f"The Computer Vision model flagged this tyre at position {pos} as **DEFECTIVE** because the neural network's "
                f"residual feature maps identified high-gradient visual irregularities consistent with carcass damage, deep cracking, "
                f"or tread chunking. The Grad-CAM heatmap highlights the specific attention zone on the image. "
                f"Physical inspection is required to determine whether the steel belt ply has been compromised."
            )

        # 5. Default grounded answer
        return (
            f"Regarding bus **{bus_id}** (position **{pos}**):\n"
            f"- Status: **{condition}**\n"
            f"- Measured Tread: **{f'{tread} mm' if tread is not None else 'Uncalibrated'}**\n"
            f"- Safety Hold: **{'ACTIVE ⛔' if safety_hold else 'CLEARED ✅'}**\n"
            f"If you have specific doubts about remaining life, alignment angles, or replacement requisitions, please feel free to ask!"
        )

gemini_service = GeminiService()
