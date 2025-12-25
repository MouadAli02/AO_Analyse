from dataclasses import dataclass, field
from typing import List
from .models import Document


@dataclass
class AOProject:
    name: str
    documents: List[Document] = field(default_factory=list)
