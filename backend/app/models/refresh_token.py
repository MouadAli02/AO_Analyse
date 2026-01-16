"""
Refresh Token Model
Stores refresh tokens for secure token rotation
"""
from datetime import datetime, UTC
from sqlalchemy import Column, String, DateTime, Boolean, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


