"""
Refresh Token Model
Stores refresh tokens for secure token rotation
"""
from datetime import datetime, UTC
from sqlalchemy import Column, String, DateTime, Boolean, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


class RefreshToken(Base):
    """
    Refresh Token for JWT token rotation
    
    Attributes:
        id: Primary key
        token: Hashed refresh token
        user_id: Foreign key to users table (UUID)
        expires_at: Token expiration timestamp
        revoked: Flag to manually revoke token
        created_at: Creation timestamp
    """
    __tablename__ = "refresh_tokens"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(500), unique=True, nullable=False, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False)

    # Relationships
    user = relationship("User", back_populates="refresh_tokens")
