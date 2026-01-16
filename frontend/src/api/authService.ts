/**
 * Authentication Service
 * Handles token refresh and authentication state
 */


export interface User {
  id: string;
  email: string;
  name: string;
  picture?: string;
  role: string;
  is_active: boolean;
  is_approved: boolean;
  created_at: string;
  last_login?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}


/**
 * Get current user from localStorage
 */
export function getCurrentUser(): User | null {
  const userStr = localStorage.getItem('user');
  if (!userStr) return null;
  
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  return !!localStorage.getItem('auth_token');
}
