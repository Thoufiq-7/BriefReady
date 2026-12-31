"""Unit tests for deterministic Readiness Score and Quote Integrity calculations."""

from app.schemas import BriefField
from app.scoring import compute_scores, readiness_band
from app.verifier import load_rulebook


def test_readiness_band_boundaries():
    assert readiness_band(0) == "Not Ready"
    assert readiness_band(39) == "Not Ready"
    assert readiness_band(40) == "Needs Clarification"
    assert readiness_band(74) == "Needs Clarification"
    assert readiness_band(75) == "Ready to Quote"
    assert readiness_band(100) == "Ready to Quote"


def test_score_math_weights_unclear_factor_and_penalties():
    pillars = load_rulebook("web")["pillars"]
    brief_fields = [
        BriefField(pillar_id="project_goal", label="Project Goal", value="Book demos", status="confirmed", weight=12, verified=True),
        BriefField(pillar_id="pages_screens", label="Pages", value="Home, Pricing", status="confirmed", weight=15, verified=True),
        BriefField(pillar_id="core_features", label="Features", value="To be confirmed", status="unclear", weight=15, verified=True),
        BriefField(pillar_id="timeline", label="Timeline", value="To be confirmed", status="unclear", weight=10, verified=True),
    ]
    # Confirmed: 12 + 15 = 27.0
    # Unclear: (15 + 10) * 0.30 = 7.5
    # Raw: 34.5 / 100 = 34.5
    # Penalty: 2 contradictions (-10) + 1 blocked claim (-5) = -15 -> 19.5 -> rounded 20
    breakdown, integrity = compute_scores(
        rulebook_pillars=pillars,
        brief_fields=brief_fields,
        verified_contradictions_count=2,
        hallucinations_blocked_count=1,
        total_claims_checked=4,
        verified_quotes_count=3,
    )

    assert breakdown.weighted_points_earned == 34.5
    assert breakdown.contradiction_penalty == 10
    assert breakdown.blocked_claim_penalty == 5
    assert breakdown.final_score == 20
    assert breakdown.band == "Not Ready"
    assert integrity == 75.0


def test_penalties_are_capped_and_score_is_clamped():
    pillars = load_rulebook("web")["pillars"]
    breakdown, integrity = compute_scores(
        rulebook_pillars=pillars,
        brief_fields=[],
        verified_contradictions_count=9,
        hallucinations_blocked_count=9,
        total_claims_checked=0,
        verified_quotes_count=0,
    )

    assert breakdown.contradiction_penalty == 15
    assert breakdown.blocked_claim_penalty == 10
    assert breakdown.final_score == 0
    assert integrity == 100.0


def test_all_domain_rulebooks_sum_to_100():
    for domain in ("web", "app", "design"):
        rb = load_rulebook(domain)
        assert sum(p["weight"] for p in rb["pillars"]) == 100
        assert 8 <= len(rb["pillars"]) <= 10
