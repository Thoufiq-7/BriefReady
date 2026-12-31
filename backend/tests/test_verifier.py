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

    # Unresolved pillars are forced to "To be confirmed": max 6 primary + overflow optional (100% covered)
    assert all(bf.value == "To be confirmed" for bf in result["brief_fields"])
    primary_qs = [q for q in result["questions"] if q.is_primary]
    assert 4 <= len(primary_qs) <= 6
    assert len(result["questions"]) == 10
    assert result["question_coverage"].uncovered_pillars == []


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


def test_cafe_message_full_pillar_coverage_includes_missing_blockers_in_primary():
    """Neighborhood cafe message (2 Confirmed, 5 Unclear, 3 Missing) MUST cover 100% of gaps."""
    raw_text = (
        "Hey! Got your number from Priya. We're opening a neighborhood roastery and cafe and need a "
        "modern, clean, responsive website ASAP with our menu & booking flow so guests can browse drinks "
        "and reserve tables online. Keep it simple and user-friendly on phones, maybe gallery, events, etc. "
        "Can you ping me on +91 98765 43210 or email maya.roasters@example.com with a quick affordable "
        "estimate? Will send photos and details soon!"
    )
    masked = mask_pii(raw_text)
    extraction = LLMExtraction(
        claims=[
            LLMClaim(
                pillar_id="project_goal",
                status="confirmed",
                title="Browse drinks and book tables",
                summary="Let guests browse drinks and reserve tables online",
                quote="guests can browse drinks and reserve tables online",
                deliverable_text="Drink menu browsing and table booking flow",
            ),
            LLMClaim(
                pillar_id="core_features",
                status="confirmed",
                title="Menu & booking flow",
                summary="Menu display and table reservation flow",
                quote="menu & booking flow",
                deliverable_text="Digital menu and table reservation integration",
            ),
            LLMClaim(
                pillar_id="pages_screens",
                status="unclear",
                title="Tentative extra sections",
                summary="Gallery, events, and etc. are tentative",
                quote="maybe gallery, events, etc.",
            ),
            LLMClaim(
                pillar_id="content_ownership",
                status="unclear",
                title="Photos arriving soon",
                summary="Photos promised later; copy owner unstated",
                quote="Will send photos and details soon",
            ),
            LLMClaim(
                pillar_id="design_direction",
                status="unclear",
                title="Vague modern/clean styling",
                summary="No brand assets or references provided",
                quote="modern, clean, responsive",
            ),
            LLMClaim(
                pillar_id="timeline",
                status="unclear",
                title="Urgent ASAP wording",
                summary="No target launch date provided",
                quote="ASAP",
            ),
            LLMClaim(
                pillar_id="budget",
                status="unclear",
                title="Vague affordable budget",
                summary="No numeric budget ceiling",
                quote="affordable",
            ),
        ],
        contradictions=[],
        # Simulate LLM only emitting questions for 4 unclear pillars and skipping all 3 missing ones!
        questions=[
            LLMQuestion(pillar_id="pages_screens", priority="blocker", question="Which exact pages do you need?", reason="Unbounded sitemap."),
            LLMQuestion(pillar_id="timeline", priority="blocker", question="What exact launch date?", reason="ASAP is vague."),
            LLMQuestion(pillar_id="budget", priority="blocker", question="What budget range?", reason="Affordable is vague."),
            LLMQuestion(pillar_id="design_direction", priority="clarify", question="Share 2-3 visual references?", reason="Modern is subjective."),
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

    unresolved = {bf.pillar_id for bf in result["brief_fields"] if bf.status in ("missing", "unclear")}
    assert len(unresolved) == 8
    missing_pillars = {bf.pillar_id for bf in result["brief_fields"] if bf.status == "missing"}
    assert {"tech_hosting", "target_audience", "definition_of_done"} == missing_pillars

    coverage = result["question_coverage"]
    assert coverage.total_unresolved_pillars == 8
    assert coverage.uncovered_pillars == []
    assert coverage.covered_by_all_count == 8

    # Every unresolved pillar must appear inside covers_pillars of at least one returned question
    all_covered = {pid for q in result["questions"] for pid in q.covers_pillars}
    assert unresolved.issubset(all_covered)

    # Top primary questions capped at <= 6 and MUST include at least one missing blocker (tech_hosting or definition_of_done)
    primary = [q for q in result["questions"] if q.is_primary]
    overflow = [q for q in result["questions"] if not q.is_primary]
    assert len(primary) <= 6
    assert len(overflow) >= 2
    assert all(q.priority == "Optional" for q in overflow)

    primary_covered = {pid for q in primary for pid in q.covers_pillars}
    assert bool(primary_covered & {"tech_hosting", "definition_of_done"})


def test_merged_followup_suppresses_resolved_vague_term_reinjection():
    """Confirming design_direction in [CLIENT FOLLOW-UP] suppresses 'modern' re-injection."""
    initial = "[INITIAL REQUEST]\nNeed a modern cafe website ASAP with Home and Menu pages."
    followup_marker = "[CLIENT FOLLOW-UP]"
    combined = (
        f"{initial}\n\n{followup_marker}\n"
        "Reference sites we love: https://roastlab.example and https://brewco.example. Use our existing logo."
    )
    followup_offset = combined.index(followup_marker) + len(followup_marker)

    extraction = LLMExtraction(
        claims=[
            # Stale unclear item from initial request — must be dropped after follow-up confirms pillar
            LLMClaim(
                pillar_id="design_direction",
                status="unclear",
                title="Vague modern adjective",
                summary="Modern has no concrete references.",
                quote="modern",
            ),
            # Follow-up confirms design_direction concretely
            LLMClaim(
                pillar_id="design_direction",
                status="confirmed",
                title="Concrete reference sites & existing logo",
                summary="Follow roastlab.example and brewco.example with existing logo",
                quote="Reference sites we love: https://roastlab.example and https://brewco.example. Use our existing logo.",
                deliverable_text="Visual design aligned to provided reference sites and existing logo",
            ),
        ],
        contradictions=[],
        questions=[],
    )

    result = verify_and_build_audit(
        extraction=extraction,
        original_text=combined,
        verification_text=combined,
        domain="web",
        mask_pii_applied=False,
        pii_redactions_count=0,
        pii_summary=[],
        mappings=[],
        model_used="test-model",
        is_merged=True,
        followup_start_offset=followup_offset,
    )

    # 'modern' span stays marked resolved=True and is NOT re-injected as unclear
    modern_span = next(v for v in result["vague_spans"] if v.term.lower() == "modern")
    assert modern_span.resolved is True

    design_unclear = [
        t for t in result["triage_items"] if t.pillar_id == "design_direction" and t.status == "unclear"
    ]
    assert design_unclear == []

    # No fallback question should be generated for design_direction
    design_questions = [q for q in result["questions"] if "design_direction" in q.covers_pillars]
    assert design_questions == []

    # Meanwhile, unresolved 'ASAP' on timeline MUST still be flagged as active vague term
    asap_span = next(v for v in result["vague_spans"] if v.term.lower() == "asap")
    assert asap_span.resolved is False
    timeline_unclear = [
        t for t in result["triage_items"] if t.pillar_id == "timeline" and t.status == "unclear"
    ]
    assert len(timeline_unclear) == 1


def test_two_round_merge_keeps_round1_confirmed_and_reaches_100_ready_to_quote():
    """Round 1 confirmation suppresses 'modern' even after Round 2 appends; all 10 pillars reach 100%."""
    combined = (
        "[INITIAL REQUEST]\n"
        "Hey! We need a modern cafe website ASAP for guests to browse drinks and book tables. "
        "Keep it simple and affordable.\n\n"
        "[CLIENT FOLLOW-UP]\n"
        "Design references we love: https://roastlab.example and https://brewco.example, using our existing logo. "
        "Pages: Home, Menu, Reservations, Contact.\n\n"
        "[CLIENT FOLLOW-UP]\n"
        "Target audience is neighborhood coffee commuters and weekend brunch guests. "
        "We will supply all final copy and photos. Hosting on Vercel with custom domain roastcafe.example "
        "built in React. Launch date is 20 June 2027. Budget is $3,000 fixed. "
        "Done means live deployment, 2 revision rounds, and mobile Chrome/Safari QA."
    )

    extraction = LLMExtraction(
        claims=[
            LLMClaim(pillar_id="project_goal", status="confirmed", title="Browse & book tables", summary="Allow guests to browse drinks and book tables", quote="guests to browse drinks and book tables"),
            LLMClaim(pillar_id="core_features", status="confirmed", title="Drinks menu and table booking", summary="Interactive drinks menu and table booking", quote="browse drinks and book tables"),
            # Stitched quote across Round 1 phrases using `...` — both segments >= 12 chars & verbatim!
            LLMClaim(
                pillar_id="design_direction",
                status="confirmed",
                title="Reference sites and existing logo",
                summary="Follow roastlab.example and brewco.example with existing logo",
                quote="Design references we love: https://roastlab.example ... using our existing logo",
            ),
            # Deliberately stale unclear claim for 'modern' from Round 0
            LLMClaim(
                pillar_id="design_direction",
                status="unclear",
                title="Vague modern wording",
                summary="Modern feels vague",
                quote="modern",
            ),
            LLMClaim(pillar_id="pages_screens", status="confirmed", title="Four exact pages", summary="Home, Menu, Reservations, Contact", quote="Pages: Home, Menu, Reservations, Contact."),
            LLMClaim(pillar_id="target_audience", status="confirmed", title="Local coffee commuters", summary="Neighborhood coffee commuters and weekend brunch guests", quote="Target audience is neighborhood coffee commuters and weekend brunch guests."),
            LLMClaim(pillar_id="content_ownership", status="confirmed", title="Client supplies copy & photos", summary="Client supplies final copy and photos", quote="We will supply all final copy and photos."),
            LLMClaim(pillar_id="tech_hosting", status="confirmed", title="React on Vercel", summary="React app hosted on Vercel with custom domain roastcafe.example", quote="Hosting on Vercel with custom domain roastcafe.example built in React."),
            LLMClaim(pillar_id="timeline", status="confirmed", title="Fixed June 20 launch", summary="Launch date is 20 June 2027", quote="Launch date is 20 June 2027."),
            LLMClaim(pillar_id="budget", status="confirmed", title="Fixed $3,000 budget", summary="$3,000 fixed budget", quote="Budget is $3,000 fixed."),
            LLMClaim(pillar_id="definition_of_done", status="confirmed", title="Handover QA criteria", summary="Live deployment, 2 revision rounds, mobile Chrome/Safari QA", quote="Done means live deployment, 2 revision rounds, and mobile Chrome/Safari QA."),
        ],
        contradictions=[],
        questions=[],
    )

    # Deliberately omit followup_start_offset to verify verifier finds the FIRST [CLIENT FOLLOW-UP] marker!
    result = verify_and_build_audit(
        extraction=extraction,
        original_text=combined,
        verification_text=combined,
        domain="web",
        mask_pii_applied=False,
        pii_redactions_count=0,
        pii_summary=[],
        mappings=[],
        model_used="test-model",
        is_merged=True,
    )

    # Stitched verbatim Round-1 quote rescued as confirmed (NOT demoted)
    design_field = next(bf for bf in result["brief_fields"] if bf.pillar_id == "design_direction")
    assert design_field.status == "confirmed"
    assert design_field.resolved_in_followup is True

    # All vague triggers ('modern', 'ASAP', 'simple', 'affordable') suppressed as resolved
    assert result["verification_summary"].vague_terms_count == 0
    assert all(v.resolved for v in result["vague_spans"])

    # Every single pillar resolved, zero questions left, 100% Ready to Quote
    assert all(bf.status == "confirmed" for bf in result["brief_fields"])
    assert result["questions"] == []
    assert result["question_coverage"].total_unresolved_pillars == 0
    assert result["question_coverage"].uncovered_pillars == []
    assert result["verification_summary"].hallucinations_blocked_count == 0
    assert result["readiness_score"] == 100
    assert result["readiness_band"] == "Ready to Quote"


def test_stitched_quote_with_any_fabricated_segment_is_still_demoted():
    """Safety check: rescue NEVER lets a fabricated segment slip through."""
    combined = "[INITIAL REQUEST]\nNeed a website.\n\n[CLIENT FOLLOW-UP]\nWe love stripe.com and linear.app as references."
    extraction = LLMExtraction(
        claims=[
            LLMClaim(
                pillar_id="design_direction",
                status="confirmed",
                title="Fake extra segment",
                summary="Fabricated budget mixed with real segment",
                quote="We love stripe.com and linear.app ... plus unlimited $50k budget",
            )
        ],
        contradictions=[],
        questions=[],
    )
    result = verify_and_build_audit(
        extraction=extraction,
        original_text=combined,
        verification_text=combined,
        domain="web",
        mask_pii_applied=False,
        pii_redactions_count=0,
        pii_summary=[],
        mappings=[],
        model_used="test-model",
        is_merged=True,
    )
    assert result["verification_summary"].hallucinations_blocked_count == 1
    assert result["confirmed_deliverables"] == []
    demoted = [t for t in result["triage_items"] if t.demoted]
    assert len(demoted) == 1
    assert demoted[0].status == "unclear"



