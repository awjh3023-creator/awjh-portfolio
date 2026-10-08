#!/usr/bin/env python3
"""Offline, read-only source audit. Writes only to this script's directory."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import hashlib, json, re, subprocess, shutil, datetime, collections

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]
SITE = ROOT / '网站文件'
ORIGINAL = ROOT / '原始素材'

def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def baseline_check(folder, baseline, expected_bytes=None):
    actual = {str(p.relative_to(folder)): p for p in folder.rglob('*') if p.is_file()}
    checks = []
    for rel, record in sorted(baseline.items()):
        expected = record if isinstance(record, str) else record['sha256']
        p = actual.get(rel)
        row = {'path': rel, 'exists': p is not None, 'expected_sha256': expected}
        if p:
            row.update(bytes=p.stat().st_size, actual_sha256=sha256(p))
            row['hash_match'] = row['actual_sha256'] == expected
            if isinstance(record, dict):
                row['size_match'] = row['bytes'] == record['bytes']
        checks.append(row)
    total = sum(p.stat().st_size for p in actual.values())
    return {'actual_file_count': len(actual), 'baseline_file_count': len(baseline),
            'actual_bytes': total, 'expected_bytes': expected_bytes,
            'total_size_match': total == expected_bytes if expected_bytes is not None else None,
            'matched_sha256_count': sum(r.get('hash_match', False) for r in checks),
            'missing': [r['path'] for r in checks if not r['exists']],
            'hash_mismatches': [r['path'] for r in checks if r['exists'] and not r['hash_match']],
            'size_mismatches': [r['path'] for r in checks if r.get('size_match') is False],
            'unexpected_files': sorted(set(actual) - set(baseline)), 'checks': checks}

baseline = json.loads((ROOT / '接续资料/网站文件完整清单.json').read_text())
previous = json.loads((ROOT / '接续资料/整理检查记录.json').read_text())
integrity = {
    'website': baseline_check(SITE, baseline, previous['website_bytes']),
    'originals': baseline_check(ORIGINAL, {r['path']: r for r in previous['original_files']}, previous['original_bytes']),
}

# The retained CRM archive manifest describes assets distributed across both folders.
crm_manifest_path = ORIGINAL / 'crm-archive/manifest.json'
crm_manifest = json.loads(crm_manifest_path.read_text())
manifest_checks, manifest_hash_checks = [], []
for record in crm_manifest:
    for field, branch in [('public', 'full'), ('thumb', 'thumbs')]:
        rel = Path('crm-archive') / branch / record[field]
        candidates = [SITE / 'assets' / rel, ORIGINAL / rel]
        found = next((p for p in candidates if p.is_file()), None)
        manifest_checks.append({'manifest': '原始素材/crm-archive/manifest.json', 'field': field,
                                'path': str(rel), 'exists': found is not None,
                                'resolved_path': str(found.relative_to(ROOT)) if found else None})
        if field == 'public' and found:
            actual_hash = sha256(found)
            manifest_hash_checks.append({'path': str(found.relative_to(ROOT)), 'manifest_sha256': record['sha256'],
                                         'actual_sha256': actual_hash, 'hash_match': actual_hash == record['sha256'],
                                         'classification': 'consistent' if actual_hash == record['sha256'] else 'auxiliary_manifest_hash_inconsistent_with_current_release_baseline'})
manifest_report = {'record_count': len(crm_manifest), 'path_checks': manifest_checks,
                   'missing_paths': [r for r in manifest_checks if not r['exists']],
                   'public_hash_checks': manifest_hash_checks,
                   'public_hash_mismatches': [r for r in manifest_hash_checks if not r['hash_match']]}

edge_path = SITE / 'edge-functions/media/[[path]].js'
edge_source = edge_path.read_text()
media_routes = json.loads(re.search(r'^const files = (\{.*\});$', edge_source, re.M).group(1))
route_checks = []
for route, info in sorted(media_routes.items()):
    h = hashlib.sha256()
    parts = []
    for i, rel in enumerate(info['parts']):
        p = SITE / rel.lstrip('/')
        expected_size = min(info['partSize'], info['bytes'] - i * info['partSize'])
        row = {'path': rel, 'exists': p.is_file(), 'expected_bytes': expected_size}
        if p.is_file():
            row.update(actual_bytes=p.stat().st_size, size_match=p.stat().st_size == expected_size)
            with p.open('rb') as f:
                for chunk in iter(lambda: f.read(1024 * 1024), b''):
                    h.update(chunk)
        parts.append(row)
    original_path = ORIGINAL / route.removeprefix('/media/assets/')
    row = {'route': route, 'expected_bytes': info['bytes'], 'expected_sha256': info['sha256'],
           'parts': parts, 'part_count': len(parts), 'expected_part_count': (info['bytes'] + info['partSize'] - 1) // info['partSize'],
           'actual_bytes': sum(p.get('actual_bytes', 0) for p in parts),
           'concatenated_sha256': h.hexdigest(),
           'concatenated_sha256_match': h.hexdigest() == info['sha256'],
           'original_path': str(original_path.relative_to(ROOT)), 'original_exists': original_path.is_file()}
    if original_path.is_file():
        row['matches_original'] = sha256(original_path) == h.hexdigest()
    route_checks.append(row)

references, anchors, html_documents, inline_scripts, dynamic_templates = [], [], {}, [], []
resource_ext = re.compile(r'\.(?:css|js|mjs|cjs|json|png|jpg|jpeg|webp|svg|gif|avif|mp4|mov|webm|woff2?|ttf|otf|bin|html)(?:[?#]|$)', re.I)

def add_ref(source, line, value, kind, base=None):
    value = value.strip()
    if not value:
        return
    parsed = urlsplit(value)
    row = {'source': str(source.relative_to(SITE)), 'line': line, 'value': value, 'kind': kind}
    if parsed.scheme or parsed.netloc or value.startswith('//'):
        row['status'] = 'embedded' if parsed.scheme in ('data', 'blob') else 'external_not_requested'
        references.append(row)
        return
    if value.startswith('#'):
        anchors.append(row)
        return
    path = unquote(parsed.path)
    if not path:
        return
    if path in media_routes:
        row.update(status='edge_media_route', resolved_path='edge-functions/media/[[path]].js',
                   part_count=len(media_routes[path]['parts']))
    elif path == '/api/dify-chat':
        target = SITE / 'cloud-functions/api/dify-chat.js'
        row.update(status='edge_cloud_route' if target.is_file() else 'missing_route',
                   resolved_path=str(target.relative_to(SITE)))
    else:
        target = (SITE / path.lstrip('/')) if path.startswith('/') else (base or source.parent) / path
        target = target.resolve()
        if target.is_dir():
            target /= 'index.html'
        try:
            resolved = str(target.relative_to(SITE))
        except ValueError:
            resolved = str(target)
        row.update(status='local_file' if target.is_file() else 'missing_local_file', resolved_path=resolved)
    references.append(row)

def css_refs(source, content, line_offset=0, base=None):
    for m in re.finditer(r'url\(\s*([\"\']?)(.*?)\1\s*\)', content, re.I | re.S):
        add_ref(source, line_offset + content.count('\n', 0, m.start()) + 1, m.group(2), 'css_url', base)
    for m in re.finditer(r'@import\s+([\"\'])(.*?)\1', content, re.I):
        add_ref(source, line_offset + content.count('\n', 0, m.start()) + 1, m.group(2), 'css_import', base)

class DocumentParser(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source, self.ids, self.named_anchors = source, set(), set()
        self.scripts, self.style_text, self.script_text = [], None, None
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        line = self.getpos()[0]
        raw_tag = self.get_starttag_text()
        if 'id' in attrs:
            self.ids.add(attrs['id'])
        if tag == 'a' and 'name' in attrs:
            self.named_anchors.add(attrs['name'])
        for name, value in attrs.items():
            if value is None:
                continue
            if name in ('src', 'href', 'poster', 'action') or (name.startswith('data-') and (resource_ext.search(value) or value.startswith('/media/'))):
                attr_match = re.search(r'\b' + re.escape(name) + r'\s*=', raw_tag, re.I)
                attr_line = line + raw_tag.count('\n', 0, attr_match.start()) if attr_match else line
                add_ref(self.source, attr_line, value, f'html_{tag}_{name}')
            elif name == 'srcset':
                for part in value.split(','):
                    if part.strip():
                        add_ref(self.source, line, part.strip().split()[0], f'html_{tag}_srcset')
            elif name == 'style':
                css_refs(self.source, value, line - 1)
        if tag == 'script':
            self.script_text = {'source': str(self.source.relative_to(SITE)), 'line': line,
                                'type': attrs.get('type', 'classic'), 'src': attrs.get('src'), 'code': ''}
            self.scripts.append(self.script_text)
        elif tag == 'style':
            self.style_text = {'line': line, 'code': ''}
    def handle_data(self, data):
        if self.script_text is not None:
            self.script_text['code'] += data
        if self.style_text is not None:
            self.style_text['code'] += data
    def handle_endtag(self, tag):
        if tag == 'script':
            self.script_text = None
        elif tag == 'style' and self.style_text is not None:
            css_refs(self.source, self.style_text['code'], self.style_text['line'] - 1)
            self.style_text = None

for p in sorted(SITE.rglob('*.html')):
    parser = DocumentParser(p)
    parser.feed(p.read_text())
    html_documents[str(p.relative_to(SITE))] = {'ids': sorted(parser.ids), 'named_anchors': sorted(parser.named_anchors),
                                             'scripts': [{k:v for k,v in s.items() if k != 'code'} for s in parser.scripts]}
    inline_scripts.extend(s for s in parser.scripts if not s['src'] and s['code'].strip())
for p in sorted(SITE.rglob('*.css')):
    css_refs(p, p.read_text())

def scan_js(source, content, line_offset=0):
    # Static source imports use the JavaScript module URL as their base.
    for m in re.finditer(r'\b(?:import|export)\s+(?:[^;\n]*?\s+from\s*)?([\"\'])([^\"\']+)\1|\bimport\s*\(\s*([\"\'])([^\"\']+)\3\s*\)', content):
        value = m.group(2) or m.group(4)
        add_ref(source, line_offset + content.count('\n', 0, m.start()) + 1, value,
                'dynamic_import_literal' if m.group(4) else 'module_import')
    # Also inspect URL-like literal paths in config objects and DOM assignments.
    for m in re.finditer(r'([\"\'`])((?:\\.|(?!\1)[^\\\n])*?)\1', content):
        value = m.group(2)
        if not value.startswith(('./', '../', '/', 'http://', 'https://')):
            continue
        if '${' in value:
            continue
        if resource_ext.search(value) or value == '/api/dify-chat':
            add_ref(source, line_offset + content.count('\n', 0, m.start()) + 1, value, 'js_path_literal')
    for m in re.finditer(r'`([^`]*\$\{[^`]+)`', content):
        value = m.group(1)
        if any(token in value for token in ('/full/', '/thumbs/', '.mp4', '.png', '.webp', '.jpg')):
            dynamic_templates.append({'source': str(source.relative_to(SITE)),
                                      'line': line_offset + content.count('\n', 0, m.start()) + 1,
                                      'template': value})

js_files = sorted(SITE.rglob('*.js'))
for p in js_files:
    if 'edge-functions' in p.parts or 'cloud-functions' in p.parts:
        # Server code is syntax checked without copying its text or environment values.
        continue
    scan_js(p, p.read_text())
for item in inline_scripts:
    if item['type'] in ('classic', 'module', 'text/javascript', 'application/javascript'):
        scan_js(SITE / item['source'], item['code'], item['line'] - 1)

# Expand the actual 44 makeSlide call sites without executing application code.
crm_path = SITE / 'crm-case.js'
crm = crm_path.read_text()
slide_re = re.compile(r'makeSlide\((\d+(?:\.\d+)?),\s*[\"\'][^\"\']+[\"\'],\s*\d+,\s*\d+(?:,\s*[\"\']([^\"\']+)[\"\'])?(?:,\s*\{(.*?)\})?\)', re.S)
slide_expansions = []
for m in slide_re.finditer(crm):
    stem, extension, options = m.group(1).replace('.', '-'), m.group(2) or 'png', m.group(3) or ''
    public_ext = re.search(r'publicExtension:\s*[\"\']([^\"\']+)[\"\']', options)
    extension = public_ext.group(1) if public_ext else extension
    line = crm.count('\n', 0, m.start()) + 1
    full = f'./assets/crm-archive/full/crm-{stem}.{extension}'
    thumb = f'./assets/crm-archive/thumbs/crm-{stem}.webp?media=20261004'
    add_ref(crm_path, line, full, 'expanded_makeSlide_full')
    add_ref(crm_path, line, thumb, 'expanded_makeSlide_thumb')
    slide_expansions.append({'source_number': m.group(1), 'line': line, 'full': full, 'thumb': thumb})

video_base = re.search(r'const videoBase\s*=\s*[\"\']([^\"\']+)[\"\']', crm).group(1)
for row in dynamic_templates:
    if row['source'] == 'crm-case.js' and row['template'].startswith('${videoBase}'):
        add_ref(crm_path, row['line'], row['template'].replace('${videoBase}', video_base), 'expanded_videoBase')
        row['coverage'] = 'expanded_constant_videoBase'
    elif row['source'] == 'crm-case.js' and row['template'].startswith('${assetBase}'):
        row['coverage'] = 'expanded_44_makeSlide_calls'
    else:
        row['coverage'] = 'not_statically_resolved'

worker_calls = []
for p in js_files:
    if 'edge-functions' in p.parts or 'cloud-functions' in p.parts:
        continue
    src = p.read_text()
    for m in re.finditer(r'new\s+Worker\(\s*new\s+URL\(\s*([\"\'])(.*?)\1\s*,\s*import\.meta\.url', src):
        row = {'source': str(p.relative_to(SITE)), 'line': src.count('\n', 0, m.start()) + 1, 'value': m.group(2)}
        add_ref(p, row['line'], row['value'], 'worker_module_url')
        worker_calls.append(row)

for row in anchors:
    doc = html_documents[row['source']]
    target = unquote(row['value'][1:])
    row['target_exists'] = not target or target in doc['ids'] or target in doc['named_anchors']
    row['classification'] = 'valid_document_anchor' if row['target_exists'] else 'existing_navigation_defect_not_missing_asset'

# Deduplicate a reference detected through multiple source patterns.
dedup = {}
for row in references:
    key = (row['source'], row['line'], row['value'])
    if key not in dedup:
        dedup[key] = {**row, 'kinds': [row['kind']]}
    elif row['kind'] not in dedup[key]['kinds']:
        dedup[key]['kinds'].append(row['kind'])
references = list(dedup.values())

node = shutil.which('node')
syntax = []
classic_files = set()
for doc_path, doc in html_documents.items():
    for item in doc['scripts']:
        if item['src'] and item['type'] != 'module':
            classic_files.add(str(((SITE / doc_path).parent / urlsplit(item['src']).path).resolve().relative_to(SITE)))
for p in js_files:
    if not node:
        break
    source = p.read_bytes()
    mode = 'commonjs' if str(p.relative_to(SITE)) in classic_files else 'module'
    result = subprocess.run([node, f'--input-type={mode}', '--check'], input=source, capture_output=True)
    syntax.append({'source': str(p.relative_to(SITE)), 'kind': 'javascript_file', 'mode': mode,
                   'exit_code': result.returncode, 'pass': result.returncode == 0,
                   'diagnostic': result.stderr.decode(errors='replace').strip()})
for item in inline_scripts:
    if not node or item['type'] not in ('classic', 'module', 'text/javascript', 'application/javascript'):
        continue
    mode = 'module' if item['type'] == 'module' else 'commonjs'
    result = subprocess.run([node, f'--input-type={mode}', '--check'], input=item['code'].encode(), capture_output=True)
    syntax.append({'source': item['source'], 'line': item['line'], 'kind': 'inline_javascript', 'mode': mode,
                   'exit_code': result.returncode, 'pass': result.returncode == 0,
                   'diagnostic': result.stderr.decode(errors='replace').strip()})
json_checks = []
for p in sorted(SITE.rglob('*.json')) + [crm_manifest_path]:
    try:
        json.loads(p.read_text())
        json_checks.append({'source': str(p.relative_to(ROOT)), 'pass': True})
    except Exception as exc:
        json_checks.append({'source': str(p.relative_to(ROOT)), 'pass': False, 'diagnostic': str(exc)})

summary = {
    'checked_at': datetime.datetime.now().astimezone().isoformat(), 'root': str(ROOT),
    'website_files': integrity['website']['actual_file_count'], 'website_sha256_matches': integrity['website']['matched_sha256_count'],
    'website_bytes': integrity['website']['actual_bytes'], 'original_files': integrity['originals']['actual_file_count'],
    'original_sha256_matches': integrity['originals']['matched_sha256_count'], 'original_bytes': integrity['originals']['actual_bytes'],
    'missing_baseline_files': len(integrity['website']['missing']) + len(integrity['originals']['missing']),
    'hash_mismatches': len(integrity['website']['hash_mismatches']) + len(integrity['originals']['hash_mismatches']),
    'html_documents': len(html_documents), 'css_files': len(list(SITE.rglob('*.css'))), 'js_files': len(js_files),
    'reference_occurrences': len(references), 'reference_statuses': dict(collections.Counter(r['status'] for r in references)),
    'unique_local_file_targets': len({r['resolved_path'] for r in references if r['status'] == 'local_file'}),
    'missing_local_references': [r for r in references if r['status'].startswith('missing')],
    'module_import_occurrences': sum(any(k in ('module_import', 'dynamic_import_literal') for k in r['kinds']) for r in references),
    'module_worker_count': len(worker_calls), 'crm_slide_calls_expanded': len(slide_expansions),
    'unresolved_dynamic_asset_templates': [r for r in dynamic_templates if r['coverage'] == 'not_statically_resolved'],
    'edge_media_routes': len(route_checks), 'edge_media_parts': sum(r['part_count'] for r in route_checks),
    'edge_media_concat_hash_matches': sum(r['concatenated_sha256_match'] for r in route_checks),
    'node_path': node, 'javascript_syntax_checks': len(syntax), 'javascript_syntax_passes': sum(r['pass'] for r in syntax),
    'javascript_syntax_failures': [r for r in syntax if not r['pass']],
    'json_syntax_checks': len(json_checks), 'json_syntax_failures': [r for r in json_checks if not r['pass']],
    'auxiliary_crm_manifest_records': len(crm_manifest), 'auxiliary_crm_manifest_paths': len(manifest_checks),
    'auxiliary_crm_manifest_missing_paths': manifest_report['missing_paths'],
    'auxiliary_crm_manifest_hash_mismatches': manifest_report['public_hash_mismatches'],
    'broken_anchor_occurrences': [r for r in anchors if not r['target_exists']],
    'limits': [
        'No application JavaScript or server function was executed; Node was used only with --check.',
        'No network request, model request, API request, credential scan, or credential capture was performed.',
        'This is a static offline resource audit. Runtime assigned values, model-returned links, user-created URLs, external services and environment configuration were not validated.',
        'Known asset templates in crm-case.js were expanded from 44 actual makeSlide calls and the videoBase constant. Other runtime value flow is covered only where its source literal is present.',
        'HTML is parsed for attributes and document anchors; CSS syntax is not certified by a full CSS parser.',
        'Production /media routes need EdgeOne function execution or a compatible local route adapter; a plain static server does not supply those route URLs.',
    ],
}
reports = {'hash-integrity.json': integrity, 'media-routes.json': route_checks,
           'crm-manifest-crosscheck.json': manifest_report,
           'resource-references.json': {'references': references, 'anchors': anchors, 'html_documents': html_documents,
                                        'worker_urls': worker_calls, 'crm_slide_expansions': slide_expansions,
                                        'dynamic_asset_templates': dynamic_templates},
           'syntax-checks.json': {'node': node, 'javascript': syntax, 'json': json_checks}, 'summary.json': summary}
for filename, content in reports.items():
    (OUT / filename).write_text(json.dumps(content, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(summary, ensure_ascii=False, indent=2))
