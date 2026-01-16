"""
Refresh Token Endpoints
Handles token refresh and logout operations
"""
import logging
from fastapi import APIRouter, Depends, HTTPException, status, Request, Response
        token_type="bearer",
    """
    Returns:
        Number of sessions terminated
    """
    # Revoke all refresh tokens for the user
    count = await TokenService.revoke_all_user_tokens(str(current_user.id), db)
    
    # Clear the HTTP-Only cookie
    response.delete_cookie(key="refresh_token")
    
    logger.info(f"User {current_user.email} logged out from {count} devices")
    
    return {
        "message": f"Logged out from {count} device(s)",
        "sessions_terminated": count
    }
