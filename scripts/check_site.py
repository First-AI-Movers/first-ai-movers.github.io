#!/usr/bin/env python3
"""Validate the static Pages tree without network access or dependencies."""
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://first-ai-movers.github.io/'
SIDECAR_ALLOWLIST = frozenset({
    'title', 'author', 'publisher', 'canonical', 'archive_url',
    'markdown_url', 'published', 'modified', 'licence', 'language',
})


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.links, self.ids, self.headings, self.jsonld = [], set(), [], []
        self.alternates = []
        self.title = ''
        self.block = None
        self._in_title = False
        self.feed(source)
        self.close()
        assert self.block is None, 'unclosed JSON-LD script'

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            assert attrs['id'] not in self.ids, 'duplicate id'
            self.ids.add(attrs['id'])
        for key in ('href', 'src'):
            if key in attrs:
                self.links.append(attrs[key])
        if tag == 'link' and attrs.get('rel') == 'alternate':
            self.alternates.append((attrs.get('type', ''), attrs.get('href', '')))
        if tag == 'title':
            self._in_title = True
        if tag in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'):
            self.headings.append(int(tag[1]))
        if tag == 'script' and attrs.get('type') == 'application/ld+json':
            self.block = ''

    def handle_data(self, data):
        if self.block is not None:
            self.block += data
        if self._in_title:
            self.title += data

    def handle_endtag(self, tag):
        if tag == 'title':
            self._in_title = False
        if tag == 'script' and self.block is not None:
            self.jsonld.append(json.loads(self.block))
            self.block = None


def local_target(url):
    parsed = urlsplit(url)
    assert parsed.scheme == 'https' and parsed.netloc == urlsplit(ORIGIN).netloc
    path = (ROOT / unquote(parsed.path).lstrip('/')).resolve()
    assert path.is_relative_to(ROOT), 'link escapes site root'
    if path.is_dir():
        path /= 'index.html'
    assert path.is_file(), f'missing internal target: {parsed.path}'
    return path, unquote(parsed.fragment)


def parse_front_matter(text):
    lines = text.splitlines()
    assert lines and lines[0].strip() == '---', 'index.md missing YAML front matter opening delimiter'
    end = lines.index('---', 1)
    meta = {}
    for line in lines[1:end]:
        if not line.strip():
            continue
        key, sep, raw = line.partition(':')
        assert sep == ':', f'malformed front matter line: {line}'
        key = key.strip()
        val = raw.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
            val = val[1:-1]
        meta[key] = val
    return meta


def main():
    pages = {path: Page(path.read_text()) for path in ROOT.glob('*.html')}
    assert ROOT / 'index.html' in pages, 'missing homepage'
    count = 0
    for path, page in pages.items():
        assert page.headings.count(1) == 1, f'{path.name}: expected one h1'
        assert page.headings[0] == 1
        assert all(b <= a + 1 for a, b in zip(page.headings, page.headings[1:])), 'heading level skipped'
        for href in page.links:
            url = urljoin(ORIGIN + path.name, href)
            parsed = urlsplit(url)
            if parsed.netloc != urlsplit(ORIGIN).netloc or parsed.scheme != 'https':
                continue
            target, fragment = local_target(url)
            if fragment:
                assert target in pages and fragment in pages[target].ids, f'missing fragment: {href}'
            count += 1

    home = pages[ROOT / 'index.html']
    assert home.jsonld, 'homepage has no JSON-LD'
    graph_nodes = [node for block in home.jsonld for node in block.get('@graph', [])]
    graph_types = {node.get('@type') for node in graph_nodes}
    for required_type in ('Organization', 'Person', 'WebSite', 'FAQPage', 'WebAPI', 'SoftwareSourceCode'):
        assert required_type in graph_types, f'homepage JSON-LD missing {required_type}'

    software_repos = {
        node.get('codeRepository')
        for node in graph_nodes
        if node.get('@type') == 'SoftwareSourceCode'
    }
    expected_tools = {
        'https://github.com/First-AI-Movers/access-path-audit',
        'https://github.com/First-AI-Movers/kev-exposure-check',
    }
    assert expected_tools <= software_repos, (
        f'homepage JSON-LD missing SoftwareSourceCode repos: {sorted(expected_tools - software_repos)}'
    )
    api_urls = {node.get('url') for node in graph_nodes if node.get('@type') == 'WebAPI'}
    mcp_url = 'https://articles-api.firstaimovers.com/'
    assert mcp_url in api_urls, f'homepage JSON-LD missing WebAPI {mcp_url}'

    md_url = ORIGIN + 'index.md'
    assert ('text/markdown', md_url) in home.alternates, 'index.html missing alternate text/markdown link'
    sidecar = ROOT / 'index.md'
    assert sidecar.is_file(), 'missing index.md Machine View sidecar'
    sidecar_text = sidecar.read_text()
    meta = parse_front_matter(sidecar_text)
    unexpected = set(meta) - SIDECAR_ALLOWLIST
    assert not unexpected, f'index.md front matter has non-allowlisted keys: {sorted(unexpected)}'
    assert meta.get('canonical') == ORIGIN, 'index.md canonical mismatch'
    assert meta.get('markdown_url') == md_url, 'index.md markdown_url mismatch'
    assert meta.get('title') == home.title.strip(), 'index.md title disagrees with index.html'
    assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', meta.get('modified', '')), (
        f'index.md modified must be YYYY-MM-DD, got {meta.get("modified")!r}'
    )
    llms_text = (ROOT / 'llms.txt').read_text()
    assert md_url in llms_text, 'llms.txt does not link index.md'
    for shared_url in sorted(expected_tools | {mcp_url}):
        assert shared_url in home.links, f'index.html missing link {shared_url}'
        assert shared_url in sidecar_text, f'index.md missing link {shared_url}'
        assert shared_url in llms_text, f'llms.txt missing link {shared_url}'

    ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
    sitemap = ET.parse(ROOT / 'sitemap.xml').getroot()
    assert sitemap.tag == ns + 'urlset', 'invalid sitemap root'
    locations = [node.text for node in sitemap.findall(ns + 'url/' + ns + 'loc')]
    assert locations and len(set(locations)) == len(locations), 'empty or duplicate sitemap locations'
    for location in locations:
        target, fragment = local_target(location)
        assert target in pages and not fragment, 'sitemap must name an HTML page without fragment'
    assert 'Sitemap: ' + ORIGIN + 'sitemap.xml' in (ROOT / 'robots.txt').read_text()
    print(f'PASS: {len(pages)} HTML pages, {count} internal links, {len(locations)} sitemap URLs, index.md sidecar, JSON-LD ({", ".join(sorted(graph_types))}) and headings')


if __name__ == '__main__':
    main()
