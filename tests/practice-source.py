"""Compare the template with a saved copy of the published kana game."""
import base64
import json
from pathlib import Path
import re
import sys

source = Path(sys.argv[1]).read_text()
template = Path('practice-settings.html').read_text()
logic = Path('practice.js').read_text()

def dataset(page, name):
    return json.loads(re.search(r'<script id="' + name + r'"[^>]*>(.*?)</script>', page, re.S)[1])

for name in ('advancedDecks', 'studyMaterials', 'studyResources'):
    assert dataset(template, name) == dataset(source, name), name
for start, end in [('const basicCards', 'const clips'), ('const ranges', 'const languageChoices'),
                   ('function focusOptions', 'function renderChoices')]:
    fragment = source[source.index(start):source.index(end)]
    assert fragment in logic, start
menu = re.compile(r'<label class="ui-choice"><input [^>]+data-section=.*?</label>')
assert len(menu.findall(template)) == 3 and menu.findall(template) == menu.findall(source)
clips = dataset(source, 'clips')
for key, clip in clips.items():
    data = Path('assets/practice', key + '.wav').read_bytes()
    assert data == base64.b64decode(clip.split(',', 1)[1]), key
print('Menus, ranges, cards, resources and', len(clips), 'recordings match the game.')
