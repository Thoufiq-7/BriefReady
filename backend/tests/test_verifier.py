"""Unit tests for quote verification, hallucination demotion, vague injection, and rulebook enforcement."""

from app.pii import mask_pii
from app.schemas import LLMClaim, LLMContradiction, LLMExtraction, LLMQuestion
from app.verifier import find_verbatim_span, verify_and_build_audit


def test_find_verbatim_span_normalizes_smart_quotes_dashes_and_whitespace():
    source = "We need a \u201cLaunch\u201d\n  page — due   June 30."
    span = find_verbatim_span('"launch" page - due june 30', source)
    assert span is not None
    start, end = span
    assert source[start:end] == "\u201cLaunch\u201d\n  page — due   June 30"


def test_hallucinated_confirmed_claim_is_demoted_and_blocked_from_deliverables():
    raw_text = "We need a website with Home and Contact pages to get dental appointments."
    extraction = LLMExtraction(
        claims=[
            LLMClaim(
                pillar_id="pages_screens",
                status="confirmed",
                title="Two core pages",
                summary="Home and Contact pages",
                quote="Home and Contact pages",
                deliverable_text="Build Home and Contact pages",
            ),
            # Fabricated quote — does NOT exist in raw_text
            LLMClaim(
                pillar_id="core_features",
                status="confirmed",
                title="Stripe billing and admin portal",
                summary="Client wants Stripe payments and admin dashboard",
                quote="include Stripe payments and an admin dashboard",
                deliverable_text="Stripe payments + admin dashboard",
            ),
            # Missing quote on confirmed item
            LLMClaim(
                pillar_id="budget",
                status="confirmed",
                title="Fixed budget",
                summary="$10,000 budget",
                quote=None,
                deliverable_text="$10k scope",
            ),
        ],
        contradictions=[],
        questions=[],
    )

    result = verify_and_build_audit(
        extraction=extraction,
        original_text=raw_text,
        verification_text=raw_text,
        domain="web",
        mask_pii_applied=False,
        pii_redactions_count=0,
        pii_summary=[],
        mappings=[],
        model_used="test-model",
    )

    # Check verified claim kept exact offset
    confirmed = [t for t in result["triage_items"] if t.status == "confirmed"]
    assert len(confirmed) == 1
    assert confirmed[0].verified is True
    assert raw_text[confirmed[0].original_span.start : confirmed[0].original_span.end] == "Home and Contact pages"

    # Both hallucinated confirmed claims MUST be auto-demoted to unclear
    demoted = [t for t in result["triage_items"] if t.demoted]
    assert len(demoted) == 2
    assert all(t.status == "unclear" for t in demoted)
    assert all(t.verified is False for t in demoted)
    assert all(t.quote is None for t in demoted)

    # Confirmed deliverables MUST contain ONLY the verified Home & Contact item
    assert len(result["confirmed_deliverables"]) == 1
    assert "Stripe" not in result["confirmed_deliverables"][0].text
    assert result["verification_summary"].hallucinations_blocked_count == 2
    assert result["verification_summary"].total_claims_checked == 3
    assert result["verification_summary"].verified_quotes_count == 1
    assert result["verification_summary"].quote_integrity_pct == 33.3

    # Brief fields for core_features and budget MUST remain "To be confirmed"
    bf_by_id = {bf.pillar_id: bf for bf in result["brief_fields"]}
    assert bf_by_id["core_features"].value == "To be confirmed"
    assert bf_by_id["budget"].value == "To be confirmed"
    assert bf_by_id["pages_screens"].value == "Home and Contact pages"


def test_vague_terms_missed_by_llm_are_deterministically_injected():
    raw_text = "Need a modern, clean website ASAP with Home, Blog, etc. Make it fast loading and affordable."
    extraction = LLMExtraction(claims=[], contradictions=[], questions=[])

    result = verify_and_build_audit(
        extraction=extraction,
        original_text=raw_text,
        verification_text=raw_text,
        domain="web",
        mask_pii_applied=False,
        pii_redactions_count=0,
        pii_summary=[],
        mappings=[],
        model_used="test-model",
    )

    vague_terms = {v.term.lower() for v in result["vague_spans"]}
    assert {"modern", "clean", "asap", "etc.", "fast loading", "affordable"}.issubset(vague_terms)

    # Every missed vague term is injected as a verified rule_engine unclear item
    rule_unclear = [t for t in result["triage_items"] if t.source == "rule_engine" and t.status == "unclear"]
    assert len(rule_unclear) >= 6
    assert all(t.verified for t in rule_unclear)

    # Unresolved pillars are forced to "To be confirmed" and questions capped between 4 and 6
    assert all(bf.value == "To be confirmed" for bf in result["brief_fields"])
    assert 4 <= len(result["questions"]) <= 6


def test_contradictions_verify_both_quotes_and_flag_unverified():
    raw_text = "We only want a simple 1-page site. Actually we also need billing, team roles, and analytics dashboard."
    extraction = LLMExtraction(
        claims=[],
        contradictions=[
            LLMContradiction(
                title="1-page vs multi-module app",
                explanation="Conflicts directly on scope size.",
                quote_a="simple 1-page site",
                quote_b="billing, team roles, and analytics dashboard",
                severity="high",
            ),
            LLMContradiction(
                title="Fake conflict",
                explanation="Should be blocked.",
                quote_a="simple 1-page site",
                quote_b="launch tomorrow with zero budget",
                severity="high",
            ),
        ],
        questions=[],
    )

    result = verify_and_build_audit(
        extraction=extraction,
        original_text=raw_text,
        verification_text=raw_text,
        domain="web",
        mask_pii_applied=False,
        pii_redactions_count=0,
        pii_summary=[],
        mappings=[],
        model_used="test-model",
    )

    c_list = result["contradictions"]
    assert c_list[0].verified is True
    assert c_list[0].quote_a == "simple 1-page site"
    assert c_list[1].verified is False
    assert result["verification_summary"].verified_contradictions_count == 1
    assert result["score_breakdown"].contradiction_penalty == 5
    assert result["score_breakdown"].blocked_claim_penalty == 5


def test_masked_pii_quotes_map_back_to_original_spans():
    raw_text = "Ping maya@example.com or +91 98765 43210. Final launch date is 15 July 2027."
    masked = mask_pii(raw_text)
    extraction = LLMExtraction(
        claims=[
            LLMClaim(
                pillar_id="timeline",
                status="confirmed",
                title="Fixed July launch",
                summary="Launch on 15 July 2027",
                quote="Final launch date is 15 July 2027",
                deliverable_text="Deliver live website by 15 July 2027",
            )
        ],
        contradictions=[],
        questions=[
            LLMQuestion(
                pillar_id="pages_screens",
                priority="blocker",
                question="Which exact pages do you need?",
                reason="Missing page list.",
            )
        ],
    )

    result = verify_and_build_audit(
        extraction=extraction,
        original_text=raw_text,
        verification_text=masked.masked_text,
        domain="web",
        mask_pii_applied=True,
        pii_redactions_count=masked.redactions_count,
        pii_summary=masked.pii_summary,
        mappings=masked.mappings,
        model_used="test-model",
    )

    item = next(t for t in result["triage_items"] if t.status == "confirmed")
    assert raw_text[item.original_span.start : item.original_span.end] == "Final launch date is 15 July 2027"
    assert masked.masked_text[item.sanitized_span.start : item.sanitized_span.end] == "Final launch date is 15 July 2027"
