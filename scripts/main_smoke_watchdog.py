#!/usr/bin/env python3
"""Keep one issue open while the newest `main-smoke` run on `main` is failing.

A run can fail before any job starts, for example when a workflow it calls cannot
be read. Such a run leaves no check on the commit, so nothing on the commit shows
it. This reads the workflow's runs instead, which list that failure too.

Failing: open the issue, or update it when the failing run changes. Passing: close
it. Still running or no run: change nothing. It never reverts or pushes.
Needs the `gh` CLI, GH_TOKEN with issues:write, and GITHUB_REPOSITORY.
"""
import json
import os
import subprocess
import sys

TITLE = "main is red: the post-merge check is failing"
MARKER = "<!-- main-smoke-watchdog -->"


def api(path, *extra):
    done = subprocess.run(["gh", "api", path, *extra], capture_output=True, text=True)
    if done.returncode:
        sys.exit(f"ERROR: gh api {path}: {done.stderr.strip()}")
    return json.loads(done.stdout)


def main():
    repo = f"repos/{os.environ['GITHUB_REPOSITORY']}"
    runs = api(f"{repo}/actions/workflows/main-smoke.yml/runs?branch=main&per_page=1")["workflow_runs"]
    if not runs or runs[0]["status"] != "completed":
        return "SKIP: no finished main-smoke run to judge"
    run = runs[0]
    # Only this watchdog's own issue: a person's issue with the same title is left alone.
    issue = next(
        (i for i in api(f"{repo}/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100")
         if MARKER in (i["body"] or "")),
        None,
    )
    if run["conclusion"] == "success":
        if issue:
            api(f"{repo}/issues/{issue['number']}/comments", "-f",
                f"body=Closed automatically: the post-merge check passed. {run['html_url']}")
            api(f"{repo}/issues/{issue['number']}", "-X", "PATCH", "-f", "state=closed")
        return "GREEN" + (f": closed #{issue['number']}" if issue else "")
    if run["conclusion"] not in ("failure", "startup_failure", "timed_out"):
        return f"SKIP: {run['conclusion']} is not a verdict"
    jobs = api(f"{repo}/actions/runs/{run['id']}/jobs?per_page=1")["total_count"]
    how = "failed" if jobs else "failed before any job started, so nothing was checked"
    body = (
        f"{MARKER}\nThe newest `main-smoke` run on `main` {how}.\n\n"
        f"- **Run:** {run['html_url']}\n- **Commit:** {run['head_sha']}\n\n"
        "This issue closes by itself when a later run passes."
    )
    if issue is None:
        opened = api(f"{repo}/issues", "-f", f"title={TITLE}", "-f", f"body={body}")
        return f"RED: opened #{opened['number']}"
    if issue["body"] != body:
        api(f"{repo}/issues/{issue['number']}", "-X", "PATCH", "-f", f"body={body}")
    return f"RED: #{issue['number']} is current"


if __name__ == "__main__":
    print(main())
