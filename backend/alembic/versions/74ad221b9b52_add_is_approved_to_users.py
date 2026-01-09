"""add_is_approved_to_users

Revision ID: 74ad221b9b52
Revises: 63bd8b2da6e9
Create Date: 2026-01-09 10:11:43.464346

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers
revision = '74ad221b9b52'
down_revision = '63bd8b2da6e9'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Ajouter la colonne is_approved avec valeur par défaut False
    op.add_column('users', sa.Column('is_approved', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    # Supprimer la colonne is_approved
    op.drop_column('users', 'is_approved')
