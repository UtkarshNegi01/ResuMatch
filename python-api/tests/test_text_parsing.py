"""
Tests for text_parsing.py. They load no models, so they run in about a second.

Run from the python-api folder:
    python -m unittest discover tests -v
"""

import os
import sys
import logging
import unittest
from types import SimpleNamespace

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
logging.disable(logging.CRITICAL)  # keep the parser's progress logs out of the test output

from text_parsing import (  # noqa: E402
    SKILL_DB, ALL_SKILLS, SKILL_ALIASES, EXACT_CASE, EVERYDAY_WORDS, AMBIGUOUS_SKILLS,
    extract_skills, flatten_skills, skill_gap_analysis, parse_sections, extract_name,
)


def skills_in(text):
    return set(flatten_skills(extract_skills(text)))


class SkillDatabaseTests(unittest.TestCase):
    def test_no_skill_is_listed_twice(self):
        duplicates = {s for s in ALL_SKILLS if ALL_SKILLS.count(s) > 1}
        self.assertEqual(duplicates, set(), "a skill in two categories is counted twice")

    def test_alias_tables_only_name_real_skills(self):
        known = set(ALL_SKILLS)
        for table in (SKILL_ALIASES, EXACT_CASE, AMBIGUOUS_SKILLS):
            self.assertEqual(set(table) - known, set())
        self.assertEqual(EVERYDAY_WORDS - known, set())

    def test_everyday_words_still_have_a_way_to_match(self):
        for skill in EVERYDAY_WORDS:
            self.assertTrue(EXACT_CASE.get(skill) or SKILL_ALIASES.get(skill), skill)


class SkillMatchingTests(unittest.TestCase):
    def test_version_numbers(self):
        self.assertEqual(skills_in("HTML5, CSS3, JavaScript"), {"html", "css", "javascript"})
        self.assertIn("python", skills_in("Python3 and Python 3.10"))
        self.assertIn("angular", skills_in("Angular v14"))
        self.assertIn("c++", skills_in("Modern C++17"))

    def test_plurals_of_multi_word_skills(self):
        self.assertEqual(skills_in("Built RESTful APIs and REST APIs"), {"rest api"})
        self.assertIn("llm", skills_in("Fine-tuned LLMs and large language models"))

    def test_common_spellings(self):
        self.assertEqual(skills_in("NodeJS, Express.js, ReactJS"), {"node.js", "express", "react"})
        self.assertEqual(skills_in("Kubernetes (K8s) on GCP"), {"kubernetes", "google cloud"})
        self.assertEqual(skills_in("sklearn and Postgres"), {"scikit-learn", "postgresql"})
        self.assertIn("go", skills_in("Backend services in Golang"))

    def test_hyphens_and_line_breaks_between_words(self):
        self.assertIn("test driven development", skills_in("Practised test-driven development"))
        self.assertIn("machine learning", skills_in("Applied machine-\nlearning"))
        self.assertIn("deep learning", skills_in("deep\nlearning"))

    def test_everyday_words_are_not_skills(self):
        found = skills_in("I can express ideas clearly and react quickly to user ids and tips")
        self.assertEqual(found & {"react", "express", "ids", "ips"}, set())

    def test_capitalised_forms_count(self):
        self.assertTrue({"react", "express"} <= skills_in("Built the UI in React with an Express API"))
        self.assertIn("machine learning", skills_in("Worked on ML pipelines"))

    def test_html_does_not_mean_machine_learning(self):
        self.assertNotIn("machine learning", skills_in("Wrote HTML pages"))

    def test_ambiguous_letters_only_in_lists(self):
        self.assertTrue({"python", "go", "sql"} <= skills_in("Python, Go, SQL"))
        self.assertTrue({"c", "c++", "c#"} <= skills_in("Languages: C, C++, C#"))
        self.assertNotIn("go", skills_in("Ready to go to market"))
        self.assertNotIn("c", skills_in("Grade C in chemistry"))

    def test_nothing_is_counted_twice(self):
        flat = flatten_skills(extract_skills("CI/CD pipelines with continuous integration"))
        self.assertEqual(flat.count("ci/cd"), 1)

    def test_flatten_removes_duplicates_keeping_order(self):
        self.assertEqual(flatten_skills({"a": ["x", "y"], "b": ["y", "z"]}), ["x", "y", "z"])

    def test_skill_gap(self):
        gap = skill_gap_analysis(["python", "sql"], ["python", "docker"])
        self.assertEqual(gap["Matched Skills"], ["python"])
        self.assertEqual(gap["Missing Skills"], ["docker"])
        self.assertEqual(gap["Bonus Skills"], ["sql"])
        self.assertEqual(gap["Skill Match %"], "50.0%")


class SectionTests(unittest.TestCase):
    RESUME = "\n".join([
        "Jane Doe",
        "LinkedIn Profile: linkedin.com/in/janedoe",
        "EDUCATION",
        "B.Tech, Computer Science",
        "Work Experience:",
        "Intern at Acme",
        "Technical Skills",
        "Python, SQL",
        "Projects",
        "Built a project in React",
        "Certifications in progress",
        "2. Certifications",
        "AWS Cloud Practitioner",
    ])

    def test_real_headings_are_found(self):
        sections = parse_sections(self.RESUME)
        self.assertEqual(
            list(sections),
            ["header", "education", "experience", "skills", "projects", "certifications"],
        )

    def test_ordinary_lines_are_not_headings(self):
        sections = parse_sections(self.RESUME)
        self.assertIn("LinkedIn Profile", sections["header"])
        self.assertNotIn("summary", sections)
        self.assertIn("Built a project in React", sections["projects"])
        self.assertIn("Certifications in progress", sections["projects"])

    def test_heading_with_content_on_the_same_line(self):
        sections = parse_sections("Jane Doe\nSkills: Python, Java\nEducation\nBSc")
        self.assertEqual(sections["skills"], "Python, Java")

    def test_heading_with_long_content_on_the_same_line(self):
        line = "Technical Skills: Project Management, Structural Analysis, Robotics and Automation, CAD"
        self.assertGreater(len(line), 80)
        self.assertIn("Robotics", parse_sections(f"Jane Doe\n{line}")["skills"])

    def test_letter_spaced_heading(self):
        self.assertIn("education", parse_sections("E D U C A T I O N\nBSc"))
        self.assertIn("experience", parse_sections("W O R K  E X P E R I E N C E\nIntern"))

    def test_repeated_heading_keeps_both_parts(self):
        sections = parse_sections("Projects\nFirst app\nSkills\nGit\nProjects\nSecond app")
        self.assertIn("First app", sections["projects"])
        self.assertIn("Second app", sections["projects"])

    def test_heading_with_no_text_before_it(self):
        self.assertNotIn("header", parse_sections("Summary\nBackend developer"))


def fake_nlp(*people):
    """A stand-in for a spaCy pipeline that reports the given PERSON entities."""
    ents = [SimpleNamespace(label_="PERSON", text=p) for p in people]
    return lambda text: SimpleNamespace(ents=ents)


class NameTests(unittest.TestCase):
    def test_skips_resume_title(self):
        self.assertEqual(extract_name("Curriculum Vitae\nJohn Doe\njohn@example.com"), "John Doe")

    def test_skips_job_title(self):
        self.assertEqual(extract_name("Software Engineer\nJohn Doe"), "John Doe")

    def test_all_caps_name(self):
        self.assertEqual(extract_name("ANANYA RAO\nFull Stack Developer"), "Ananya Rao")

    def test_name_on_a_contact_line(self):
        self.assertEqual(extract_name("John Doe | john@example.com | +91 98765 43210"), "John Doe")

    def test_name_label_and_relation_noise(self):
        self.assertEqual(extract_name("Name: Neha Singh"), "Neha Singh")
        self.assertEqual(extract_name("Resume\nAmit Verma S/O Raj Verma"), "Amit Verma")

    def test_degree_and_skill_lines_are_not_names(self):
        text = "john@example.com\nB.Tech Computer Science\nMachine Learning\nData Science"
        self.assertEqual(extract_name(text), "Candidate")

    def test_spacy_used_when_lines_do_not_help(self):
        text = "Contact: 555 0100\nI worked with the team on many things."
        self.assertEqual(extract_name(text, fake_nlp("Mary Jane Watson")), "Mary Jane Watson")

    def test_bad_spacy_guess_is_rejected(self):
        text = "john@example.com\n12345"
        self.assertEqual(extract_name(text, fake_nlp("Python Developer")), "Candidate")


if __name__ == "__main__":
    unittest.main()
