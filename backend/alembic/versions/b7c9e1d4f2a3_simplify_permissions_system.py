"""simplify_permissions_system

Revision ID: b7c9e1d4f2a3
Revises: 9f3e4d2a1b5c
Create Date: 2026-01-22 15:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers
revision = 'b7c9e1d4f2a3'
down_revision = '9f3e4d2a1b5c'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """
    Simplifie le système de permissions en gardant uniquement :
    - can_view : droit de lecture
    - can_edit : droit de modification global (toutes enveloppes + documents + statut)
    
    Supprime les colonnes granulaires :
    - can_edit_administrative, can_edit_technique, can_edit_financiere
    - can_upload_documents, can_delete_documents
    - can_change_status, can_export, can_view_documents
    """
    
    # Ajouter la nouvelle colonne can_edit
    # Par défaut True si l'utilisateur a AU MOINS UNE permission d'édition
    op.add_column('ao_user_permissions', sa.Column('can_edit', sa.Boolean(), nullable=True))
    
    # Migrer les données : can_edit = True si au moins une permission d'édition existe
    op.execute("""
        UPDATE ao_user_permissions
        SET can_edit = (
            can_edit_administrative = TRUE OR
            can_edit_technique = TRUE OR
            can_edit_financiere = TRUE OR
            can_upload_documents = TRUE OR
            can_delete_documents = TRUE OR
            can_change_status = TRUE
        )
    """)
    
    # Rendre la colonne non nullable
    op.alter_column('ao_user_permissions', 'can_edit', nullable=False, server_default=sa.false())
    
    # Supprimer les anciennes colonnes granulaires
    op.drop_column('ao_user_permissions', 'can_edit_administrative')
    op.drop_column('ao_user_permissions', 'can_edit_technique')
    op.drop_column('ao_user_permissions', 'can_edit_financiere')
    op.drop_column('ao_user_permissions', 'can_view_documents')
    op.drop_column('ao_user_permissions', 'can_upload_documents')
    op.drop_column('ao_user_permissions', 'can_delete_documents')
    op.drop_column('ao_user_permissions', 'can_change_status')
    op.drop_column('ao_user_permissions', 'can_export')


def downgrade() -> None:
    """Restaure le système de permissions granulaires."""
    
    # Recréer les colonnes granulaires
    op.add_column('ao_user_permissions', sa.Column('can_edit_administrative', sa.Boolean(), nullable=True))
    op.add_column('ao_user_permissions', sa.Column('can_edit_technique', sa.Boolean(), nullable=True))
    op.add_column('ao_user_permissions', sa.Column('can_edit_financiere', sa.Boolean(), nullable=True))
    op.add_column('ao_user_permissions', sa.Column('can_view_documents', sa.Boolean(), nullable=True))
    op.add_column('ao_user_permissions', sa.Column('can_upload_documents', sa.Boolean(), nullable=True))
    op.add_column('ao_user_permissions', sa.Column('can_delete_documents', sa.Boolean(), nullable=True))
    op.add_column('ao_user_permissions', sa.Column('can_change_status', sa.Boolean(), nullable=True))
    op.add_column('ao_user_permissions', sa.Column('can_export', sa.Boolean(), nullable=True))
    
    # Migrer les données : si can_edit=True, donner toutes les permissions
    op.execute("""
        UPDATE ao_user_permissions
        SET 
            can_edit_administrative = can_edit,
            can_edit_technique = can_edit,
            can_edit_financiere = can_edit,
            can_view_documents = TRUE,
            can_upload_documents = can_edit,
            can_delete_documents = can_edit,
            can_change_status = can_edit,
            can_export = TRUE
    """)
    
    # Rendre les colonnes non nullable avec leurs valeurs par défaut
    op.alter_column('ao_user_permissions', 'can_edit_administrative', nullable=False, server_default=sa.false())
    op.alter_column('ao_user_permissions', 'can_edit_technique', nullable=False, server_default=sa.false())
    op.alter_column('ao_user_permissions', 'can_edit_financiere', nullable=False, server_default=sa.false())
    op.alter_column('ao_user_permissions', 'can_view_documents', nullable=False, server_default=sa.true())
    op.alter_column('ao_user_permissions', 'can_upload_documents', nullable=False, server_default=sa.false())
    op.alter_column('ao_user_permissions', 'can_delete_documents', nullable=False, server_default=sa.false())
    op.alter_column('ao_user_permissions', 'can_change_status', nullable=False, server_default=sa.false())
    op.alter_column('ao_user_permissions', 'can_export', nullable=False, server_default=sa.true())
    
    # Supprimer la colonne can_edit
    op.drop_column('ao_user_permissions', 'can_edit')
