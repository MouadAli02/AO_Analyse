import json
from pathlib import Path
from app.schemas.extraction import ExtractionOCRSchema
from pydantic import ValidationError

json_path = Path('../data/output/ao_f75661fd-746b-4ebe-beee-faed8be8a4ec.json')
raw_json = json.load(json_path.open('r', encoding='utf-8'))

try:
    ExtractionOCRSchema(**raw_json)
    print('✅ Validation OK')
except ValidationError as e:
    print('❌ Validation Errors:')
    for error in e.errors():
        print(f"  - Field: {error['loc']}")
        print(f"    Error: {error['msg']}")
        print(f"    Type: {error['type']}")
        print()
