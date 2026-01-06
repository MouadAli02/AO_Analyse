"""add_business_status_field

Revision ID: 4f8380cfae67
Revises: 70d6ce52f223
Create Date: 2026-01-06 12:13:45.783460

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers
revision = '4f8380cfae67'
down_revision = '70d6ce52f223'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Ajouter la colonne business_status avec une valeur par défaut
    op.add_column('appel_offres', sa.Column('business_status', sa.String(50), nullable=False, server_default='brouillon'))
    # Créer un index sur business_status
    op.create_index('ix_appel_offres_business_status', 'appel_offres', ['business_status'])


def downgrade() -> None:
    # Supprimer l'index
    op.drop_index('ix_appel_offres_business_status', 'appel_offres')
    # Supprimer la colonne
    op.drop_column('appel_offres', 'business_status')
