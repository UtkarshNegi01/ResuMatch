"""
Tests for resume_structure.py (no models needed).

Run from the python-api folder:
    python -m unittest discover tests -v
"""

import io
import os
import sys
import logging
import unittest
import zipfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
logging.disable(logging.CRITICAL)

from text_parsing import ALL_SKILLS  # noqa: E402
from resume_structure import (  # noqa: E402
    SKILL_DISPLAY, display_skill, extract_docx_text, file_kind, split_dates, structure_section,
    structure_resume,
)

# Shaped like pdfminer output: bullets on their own line, wrapped lines, a form feed.
PDF_LIKE = """Ananya Rao
ananya.rao@example.com | +91 98765 43210 | linkedin.com/in/ananya-rao

Summary
Backend developer who builds APIs with Node.js and
measures what she ships.

Experience
Software Engineer Intern, Acme Labs        Jun 2023 – Aug 2023
•
Cut API response time by 40% by adding a Redis cache in front of
the orders service.
• Wrote integration tests that caught 12 regressions before release.

Projects
Placement Portal | React, Node.js, MongoDB
- Built job search with filters used by 300 students.
\x0c
Education
B.Tech, Computer Science — XYZ University 2020 - 2024
CGPA: 8.4

Skills
Languages: Python, JavaScript, SQL
Tools: Git, Docker
"""


def make_docx(paragraphs):
    """A minimal .docx in memory. A paragraph given as ('list', text) is a list item."""
    w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
    body = []
    for p in paragraphs:
        is_list = isinstance(p, tuple)
        text = p[1] if is_list else p
        ppr = '<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>' if is_list else ""
        body.append(f'<w:p>{ppr}<w:r><w:t xml:space="preserve">{text}</w:t></w:r></w:p>')
    xml = f'<?xml version="1.0"?><w:document xmlns:w="{w}"><w:body>{"".join(body)}</w:body></w:document>'
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("[Content_Types].xml", "<Types/>")
        z.writestr("word/document.xml", xml)
    return buf.getvalue()


class SplitDatesTests(unittest.TestCase):
    def test_trailing_month_range(self):
        self.assertEqual(split_dates("Intern, Acme   Jun 2023 – Aug 2023"), ("Intern, Acme", "Jun 2023 – Aug 2023"))

    def test_present_and_full_month_names(self):
        self.assertEqual(split_dates("Developer at Foo (January 2022 - Present)"),
                         ("Developer at Foo", "January 2022 - Present"))

    def test_year_range_and_leading_dates(self):
        self.assertEqual(split_dates("B.Tech, XYZ University 2020 - 2024"), ("B.Tech, XYZ University", "2020 - 2024"))
        self.assertEqual(split_dates("2021 – 2022 | Teaching Assistant"), ("Teaching Assistant", "2021 – 2022"))

    def test_no_dates_and_not_ordinary_numbers(self):
        self.assertEqual(split_dates("Grew users to 300 in a month"), ("Grew users to 300 in a month", ""))
        self.assertEqual(split_dates("Python 3.10 and Node 20"), ("Python 3.10 and Node 20", ""))

    def test_a_line_that_is_only_a_date_is_kept(self):
        self.assertEqual(split_dates("2024"), ("2024", ""))


class StructureSectionTests(unittest.TestCase):
    def setUp(self):
        from text_parsing import parse_sections
        self.sections = parse_sections(PDF_LIKE)

    def test_title_with_dates_then_bullets(self):
        blocks = structure_section(self.sections["experience"])
        self.assertEqual(blocks[0], {"kind": "title", "text": "Software Engineer Intern, Acme Labs",
                                     "dates": "Jun 2023 – Aug 2023"})
        self.assertEqual([b["kind"] for b in blocks], ["title", "bullet", "bullet"])

    def test_lone_bullet_glyph_and_wrapped_line_are_joined(self):
        bullet = structure_section(self.sections["experience"])[1]["text"]
        self.assertEqual(bullet, "Cut API response time by 40% by adding a Redis cache in front of the orders service.")

    def test_dash_bullets_and_form_feed(self):
        blocks = structure_section(self.sections["projects"])
        self.assertEqual(blocks[0]["kind"], "title")
        self.assertEqual(blocks[1], {"kind": "bullet", "text": "Built job search with filters used by 300 students."})

    def test_wrapped_summary_is_one_paragraph(self):
        blocks = structure_section(self.sections["summary"])
        self.assertEqual(len(blocks), 1)
        self.assertTrue(blocks[0]["text"].endswith("measures what she ships."))

    def test_skill_lines_stay_separate(self):
        texts = [b["text"] for b in structure_section(self.sections["skills"])]
        self.assertEqual(texts, ["Languages: Python, JavaScript, SQL", "Tools: Git, Docker"])

    def test_numbers_that_are_not_list_markers(self):
        blocks = structure_section("Scored 3.5 GPA\n-based on coursework\n1. Led a team of 4")
        # Only "1. Led" is a list item; "3.5" and "-based" are ordinary text.
        self.assertEqual([b["kind"] for b in blocks], ["text", "title", "bullet"])
        self.assertEqual(blocks[0]["text"], "Scored 3.5 GPA")
        self.assertEqual(blocks[2]["text"], "Led a team of 4")

    def test_lowercase_line_after_a_blank_still_continues(self):
        blocks = structure_section("• Built an API with a p95\n\nlatency under 120 ms.\n\nPlacement Portal", "entries")
        self.assertEqual(blocks[0]["text"], "Built an API with a p95 latency under 120 ms.")
        self.assertEqual(blocks[1]["text"], "Placement Portal")

    def test_empty_section(self):
        self.assertEqual(structure_section(""), [])
        self.assertEqual(structure_section("\n  \n•\n"), [])


# What pdfminer returns for a resume printed by Chrome: list bullets are drawn as shapes,
# so there is no bullet character, and blank lines separate titles from their items.
GLYPHLESS_EXPERIENCE = (
    "Software Developer Intern, Brightpath Edtech    Jan 2024 – Jun 2024\n\n"
    "Built a course recommendation API in Node.js and Express that served 15,000 requests a day with a p95\n"
    "latency under 120 ms.\n"
    "Moved the dashboard from REST polling to WebSockets, cutting server load by 35%.\n\n"
    "Web Development Intern, Pixel Studio    May 2023 – Jul 2023\n\n"
    "Shipped 6 responsive landing pages in React and Tailwind in 2023.\n"
)


class GlyphlessListTests(unittest.TestCase):
    def test_entries_use_layout_when_there_are_no_bullet_characters(self):
        blocks = structure_section(GLYPHLESS_EXPERIENCE, "entries")
        self.assertEqual([b["kind"] for b in blocks], ["title", "bullet", "bullet", "title", "bullet"])
        self.assertEqual(blocks[0]["dates"], "Jan 2024 – Jun 2024")
        self.assertTrue(blocks[1]["text"].endswith("p95 latency under 120 ms."))
        # A year inside a bullet is part of the sentence, not a date column.
        self.assertEqual(blocks[4]["text"], "Shipped 6 responsive landing pages in React and Tailwind in 2023.")

    def test_items_layout_makes_every_line_a_list_item(self):
        blocks = structure_section("AWS Certified Cloud Practitioner (2023)\nMeta Front-End Developer", "items")
        self.assertEqual(blocks, [
            {"kind": "bullet", "text": "AWS Certified Cloud Practitioner", "dates": "2023"},
            {"kind": "bullet", "text": "Meta Front-End Developer"},
        ])

    def test_without_a_layout_plain_lines_stay_text(self):
        kinds = {b["kind"] for b in structure_section(GLYPHLESS_EXPERIENCE)}
        self.assertNotIn("bullet", kinds)


class StructureResumeTests(unittest.TestCase):
    def test_contact_and_sections(self):
        data = structure_resume(PDF_LIKE, "Ananya Rao")
        self.assertEqual(data["name"], "Ananya Rao")
        self.assertEqual(data["email"], "ananya.rao@example.com")
        self.assertEqual(data["phone"], "+91 98765 43210")
        self.assertEqual(data["linkedin"], "https://www.linkedin.com/in/ananya-rao")
        self.assertEqual(list(data["sections"]), ["summary", "experience", "projects", "education", "skills"])
        self.assertIn("Docker", data["skills"])
        self.assertIn("JavaScript", data["skills"])
        self.assertIn("Node.js", data["skills"])

    def test_student_template_heading_and_inline_dates_read_back(self):
        # The editor's own PDF output: "Internships & Experience" heading, date after a "|".
        text = ("Internships & Experience\n\nSoftware Intern, Acme | Jan 2024 – Jun 2024\n\n"
                "Built the billing API.\n\nEducation\n\nB.E., Computer Engineering | 2024\n")
        sections = structure_resume(text)["sections"]
        self.assertEqual(sections["experience"][0], {"kind": "title", "text": "Software Intern, Acme",
                                                     "dates": "Jan 2024 – Jun 2024"})
        self.assertEqual(sections["education"][0]["dates"], "2024")

    def test_unknown_name_and_missing_contact_are_none(self):
        data = structure_resume("Experience\n• Did things for a long time at a company", "Candidate")
        self.assertIsNone(data["name"])
        self.assertIsNone(data["phone"])
        self.assertIsNone(data["linkedin"])


class SkillDisplayTests(unittest.TestCase):
    def test_display_names_only_cover_real_skills(self):
        self.assertEqual(set(SKILL_DISPLAY) - set(ALL_SKILLS), set())

    def test_title_case_fallback(self):
        self.assertEqual(display_skill("spring boot"), "Spring Boot")
        self.assertEqual(display_skill("c++"), "C++")


class FileTests(unittest.TestCase):
    def test_docx_paragraphs_and_list_items(self):
        data = make_docx(["Ananya Rao", "Experience", "Intern, Acme 2023", ("list", "Built &amp; shipped APIs")])
        self.assertEqual(extract_docx_text(data), "Ananya Rao\nExperience\nIntern, Acme 2023\n• Built & shipped APIs")

    def test_file_kind_reads_content_not_names(self):
        self.assertEqual(file_kind(b"%PDF-1.7 ..."), "pdf")
        self.assertEqual(file_kind(make_docx(["x"])), "docx")
        self.assertIsNone(file_kind(b"PK\x03\x04not really a zip"))
        self.assertIsNone(file_kind(b"<html>"))


if __name__ == "__main__":
    unittest.main()
