"""Unit tests for deterministic PII masking and bidirectional span mapping."""

from app.pii import map_masked_span_to_original, mask_pii


def test_masks_email_indian_phone_international_phone_url_and_handle():
    text = (
        "Contact Maya at maya.clinic@example.com or +91 98765 43210 / 9820112233. "
        "US line +1 (415) 555-0192. Ref https://demo.example.com/site and @rohan_ops. "
        "Duplicate email maya.clinic@example.com."
    )
    result = mask_pii(text)

    assert "maya.clinic@example.com" not in result.masked_text
    assert "+91 98765 43210" not in result.masked_text
    assert "9820112233" not in result.masked_text
    assert "+1 (415) 555-0192" not in result.masked_text
    assert "https://demo.example.com/site" not in result.masked_text
    assert "@rohan_ops" not in result.masked_text

    assert result.masked_text.count("[EMAIL_1]") == 2
    assert "[PHONE_1]" in result.masked_text
    assert "[PHONE_2]" in result.masked_text
    assert "[PHONE_3]" in result.masked_text
    assert "[URL_1]" in result.masked_text
    assert "[HANDLE_1]" in result.masked_text
    assert result.redactions_count == 7


def test_does_not_mask_dates_or_budget_amounts():
    text = "Launch date 2026-12-15 with budget $5000 or Rs 45000 and 5 pages."
    result = mask_pii(text)

    assert result.redactions_count == 0
    assert result.masked_text == text


def test_bidirectional_span_mapping_stays_exact():
    text = "Email maya.clinic@example.com about Home, Services, and Pricing pages."
    result = mask_pii(text)

    target = "Home, Services, and Pricing pages"
    m_start = result.masked_text.index(target)
    m_end = m_start + len(target)
    o_start, o_end = map_masked_span_to_original(m_start, m_end, result.mappings)

    assert text[o_start:o_end] == target

    # Mapping a masked token span should recover the full original PII substring.
    tok_start = result.masked_text.index("[EMAIL_1]")
    tok_end = tok_start + len("[EMAIL_1]")
    po_start, po_end = map_masked_span_to_original(tok_start, tok_end, result.mappings)
    assert text[po_start:po_end] == "maya.clinic@example.com"


def test_empty_handle_collision_with_email_domain_is_avoided():
    text = "Reach founder@tiffinhub.example right away."
    result = mask_pii(text)
    assert "[HANDLE_1]" not in result.masked_text
    assert "[EMAIL_1]" in result.masked_text
    assert result.redactions_count == 1
