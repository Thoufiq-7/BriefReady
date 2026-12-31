"""Deterministic Scope Readiness & Quote Integrity score calculator."""

from __future__ import annotations

from typing import Any, Dict, List, Tuple

from .schemas import BriefField, PillarScoreDetail, ReadinessBand, ScoreBreakdown

CONFIRMED_FACTOR = 1.0
UNCLEAR_FACTOR = 0.30
MISSING_FACTOR = 0.0

CONTRADICTION_PENALTY_EACH = 5
CONTRADICTION_PENALTY_CAP = 15

BLOCKED_CLAIM_PENALTY_EACH = 5
BLOCKED_CLAIM_PENALTY_CAP = 10


def readiness_band(score: int) -> ReadinessBand:
    """Assign deterministic readiness band from rounded integer score."""
    if score < 40:
        return "Not Ready"
    if score < 75:
        return "Needs Clarification"
    return "Ready to Quote"


def compute_scores(
    *,
    rulebook_pillars: List[Dict[str, Any]],
    brief_fields: List[BriefField],
    verified_contradictions_count: int,
    hallucinations_blocked_count: int,
    total_claims_checked: int,
    verified_quotes_count: int,
) -> Tuple[ScoreBreakdown, float]:
    """Compute transparent deterministic Readiness Score and Quote Integrity %."""
    field_by_id = {bf.pillar_id: bf for bf in brief_fields}

    total_weight = sum(int(p["weight"]) for p in rulebook_pillars) or 100
    weighted_earned = 0.0
    confirmed_count = 0
    unclear_count = 0
    missing_count = 0
    details: List[PillarScoreDetail] = []

    for pillar in rulebook_pillars:
        pid = pillar["id"]
        weight = int(pillar["weight"])
        bf = field_by_id.get(pid)
        status = bf.status if bf else "missing"

        if status == "confirmed":
            factor = CONFIRMED_FACTOR
            confirmed_count += 1
        elif status == "unclear":
            factor = UNCLEAR_FACTOR
            unclear_count += 1
        else:
            factor = MISSING_FACTOR
            missing_count += 1

        pts = round(weight * factor, 2)
        weighted_earned += pts
        details.append(
            PillarScoreDetail(
                pillar_id=pid,
                label=pillar["label"],
                weight=weight,
                status=status,
                factor=factor,
                points_earned=pts,
            )
        )

    raw_percentage = (weighted_earned / total_weight) * 100.0
    contradiction_penalty = min(
        CONTRADICTION_PENALTY_CAP,
        max(0, verified_contradictions_count) * CONTRADICTION_PENALTY_EACH,
    )
    blocked_claim_penalty = min(
        BLOCKED_CLAIM_PENALTY_CAP,
        max(0, hallucinations_blocked_count) * BLOCKED_CLAIM_PENALTY_EACH,
    )
    final_score = int(
        round(max(0.0, min(100.0, raw_percentage - contradiction_penalty - blocked_claim_penalty)))
    )
    band = readiness_band(final_score)

    parts = [
        f"{confirmed_count}/{len(rulebook_pillars)} confirmed",
        f"{unclear_count} unclear (×0.30)",
        f"{round(weighted_earned, 1)}/{total_weight} pts",
    ]
    if contradiction_penalty > 0:
        parts.append(f"-{contradiction_penalty} conflicts")
    if blocked_claim_penalty > 0:
        parts.append(f"-{blocked_claim_penalty} blocked claims")
    formula_summary = " · ".join(parts)

    quote_integrity_pct = (
        round((verified_quotes_count / total_claims_checked) * 100.0, 1)
        if total_claims_checked > 0
        else 100.0
    )

    breakdown = ScoreBreakdown(
        confirmed_pillars_count=confirmed_count,
        unclear_pillars_count=unclear_count,
        missing_pillars_count=missing_count,
        total_pillars_count=len(rulebook_pillars),
        weighted_points_earned=round(weighted_earned, 2),
        total_weight=total_weight,
        raw_percentage=round(raw_percentage, 1),
        contradiction_penalty=contradiction_penalty,
        blocked_claim_penalty=blocked_claim_penalty,
        final_score=final_score,
        band=band,
        formula_summary=formula_summary,
        pillars=details,
    )
    return breakdown, quote_integrity_pct
