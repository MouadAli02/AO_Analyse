"""increase_time_fields_varchar_size

Revision ID: 6ef2d1a662bc
Revises: b7c9e1d4f2a3
Create Date: 2026-01-22 16:01:29.958195

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers
revision = '6ef2d1a662bc'
down_revision = 'b7c9e1d4f2a3'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Increase VARCHAR size for time fields from 10 to 50
    op.alter_column('donnees_metier', 'heure_publication',
                    type_=sa.String(50),
                    existing_type=sa.String(10),
                    existing_nullable=True)
    op.alter_column('donnees_metier', 'heure_remise_plis',
                    type_=sa.String(50),
                    existing_type=sa.String(10),
                    existing_nullable=True)
    op.alter_column('donnees_metier', 'heure_ouverture',
                    type_=sa.String(50),
                    existing_type=sa.String(10),
                    existing_nullable=True)


def downgrade() -> None:
    # Revert VARCHAR size for time fields back to 10
    op.alter_column('donnees_metier', 'heure_publication',
                    type_=sa.String(10),
                    existing_type=sa.String(50),
                    existing_nullable=True)
    op.alter_column('donnees_metier', 'heure_remise_plis',
                    type_=sa.String(10),
                    existing_type=sa.String(50),
                    existing_nullable=True)
    op.alter_column('donnees_metier', 'heure_ouverture',
                    type_=sa.String(10),
                    existing_type=sa.String(50),
                    existing_nullable=True)
