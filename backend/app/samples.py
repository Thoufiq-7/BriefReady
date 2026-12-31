"""Curated realistic client request samples for instant 1-click evaluation."""

from __future__ import annotations

from typing import List

from .schemas import SampleMessage

SAMPLES: List[SampleMessage] = [
    SampleMessage(
        id="cafe-website",
        title="Messy Cafe Website",
        channel="WhatsApp",
        domain="web",
        subtitle="Vague styling cues ('modern', 'simple', 'ASAP'), missing content owner, deadline, and budget.",
        raw_text=(
            "Hey! Got your number from Priya. We're opening a neighborhood roastery and cafe and need a "
            "modern, clean, responsive website ASAP with our menu & booking flow so guests can browse drinks "
            "and reserve tables online. Keep it simple and user-friendly on phones, maybe gallery, events, etc. "
            "Can you ping me on +91 98765 43210 or email maya.roasters@example.com with a quick affordable "
            "estimate? Will send photos and details soon!"
        ),
    ),
    SampleMessage(
        id="startup-app-email",
        title="Vague Startup App",
        channel="Email",
        domain="app",
        subtitle="Analogy-heavy brief ('like Uber'), missing platform, auth, and budget.",
        raw_text=(
            "Hi team,\n\n"
            "We're launching a hyperlocal home-chef delivery startup in Bengaluru — basically like Uber "
            "for homemade tiffins, scalable and intuitive, with live tracking, menus, reviews, and more. "
            "Need an MVP built fast so we can pitch investors soon. We want something cool and premium "
            "that feels best-in-class for busy office workers. Reach me at founder@tiffinhub.example "
            "or +1 (415) 555-0192 to discuss next steps.\n\n"
            "Best,\nArjun"
        ),
    ),
    SampleMessage(
        id="contradictory-redesign",
        title="Contradictory Redesign",
        channel="Slack",
        domain="design",
        subtitle="Conflicting scope ('simple 1-page') vs dashboard + 'low budget' vs urgent Friday deadline.",
        raw_text=(
            "Quick ask for our SaaS redesign — we only want a simple, minimal 1-page refresh, very "
            "cheap and budget-friendly. Actually it also needs the analytics dashboard, team permissions, "
            "billing/invoice screens, onboarding flow, and mobile app views updated in Figma with a "
            "reusable component library. Make it feel premium and modern. Very urgent — need final "
            "approved handoff files by this Friday! Contact @rohan_ops or https://demo.saasflow.example/old."
        ),
    ),
    SampleMessage(
        id="hinglish-chat",
        title="Hinglish Freelance Chat",
        channel="WhatsApp",
        domain="web",
        subtitle="Real-world mixed English/Hindi freelance chat with informal urgency cues.",
        raw_text=(
            "Bhai ek simple sa website chahiye mere catering business ke liye. Thoda modern aur achha "
            "design ho, fast loading aur responsive mobile par. Menu list, gallery aur enquiry form "
            "chahiye bas. Budget sasta / affordable rakhna yaar, aur kaam jaldi complete kar dena "
            "next month function hai. Call karo 9820112233 par discuss karne ke liye, email "
            "spicebox.catering@example.com."
        ),
    ),
]


def get_samples() -> List[SampleMessage]:
    """Return all curated sample client messages."""
    return SAMPLES
