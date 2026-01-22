"""add_ao_user_permissions_table

Revision ID: 9f3e4d2a1b5c
Revises: 33b0eebc21f1
Create Date: 2026-01-21 14:30:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import uuid

# revision identifiers
revision = '9f3e4d2a1b5c'
down_revision = '33b0eebc21f1'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Créer la table ao_user_permissions
    op.create_table(
        'ao_user_permissions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False, index=True),
        # ao_id doit correspondre au type de appel_offres.id qui est UUID(as_uuid=False)
        sa.Column('ao_id', postgresql.UUID(as_uuid=False), nullable=False, index=True),
        
        # Permissions granulaires
        sa.Column('can_view', sa.Boolean(), nullable=False, default=True),
        sa.Column('can_edit_administrative', sa.Boolean(), nullable=False, default=False),
        sa.Column('can_edit_technique', sa.Boolean(), nullable=False, default=False),
        sa.Column('can_edit_financiere', sa.Boolean(), nullable=False, default=False),
        sa.Column('can_view_documents', sa.Boolean(), nullable=False, default=True),
        sa.Column('can_upload_documents', sa.Boolean(), nullable=False, default=False),
        sa.Column('can_delete_documents', sa.Boolean(), nullable=False, default=False),
        sa.Column('can_change_status', sa.Boolean(), nullable=False, default=False),
        sa.Column('can_export', sa.Boolean(), nullable=False, default=True),
        
        # Métadonnées
        sa.Column('custom_permissions', postgresql.JSONB(), nullable=True),
        sa.Column('notes', sa.String(500), nullable=True),
        
        # Audit
        sa.Column('granted_by', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('granted_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now(), onupdate=sa.func.now()),
        sa.Column('revoked_at', sa.DateTime(), nullable=True),
        
        # Foreign keys
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['ao_id'], ['appel_offres.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['granted_by'], ['users.id']),
        
        # Contrainte d'unicité
        sa.UniqueConstraint('user_id', 'ao_id', name='uq_user_ao'),
    )
    
    # Créer les index
    op.create_index('ix_ao_user_permissions_id', 'ao_user_permissions', ['id'])


def downgrade() -> None:
    # Supprimer les index
    op.drop_index('ix_ao_user_permissions_id', 'ao_user_permissions')
    
    # Supprimer la table
    op.drop_table('ao_user_permissions')
