"""merge_heads

Revision ID: 33b0eebc21f1
Revises: 88917a2911f0, a5c88ba67676, fc11ce03442c
Create Date: 2026-01-09 12:33:30.773690

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers
revision = '33b0eebc21f1'
down_revision = ('88917a2911f0', 'a5c88ba67676', 'fc11ce03442c')
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
