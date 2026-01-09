/**
 * API Interceptor for Auto Token Refresh
 * 
 * Intercepts 401 errors and automatically refreshes access token
 * using the HTTP-Only refresh token cookie
 */

import { refreshAccessToken } from '../api/authService';

interface FetchOptions extends RequestInit {
  _retry?: boolean;
}

/**
 * Enhanced fetch with automatic token refresh
 * 
 * Usage:
 *   const response = await fetchWithRefresh('/api/endpoint', { ... });
 */
export async function fetchWithRefresh(
  url: string, 
  options: FetchOptions = {}
): Promise<Response> {
  // Add authorization header if token exists
  const token = localStorage.getItem('auth_token');
  
  if (token && !options.headers) {
    options.headers = {};
  }
  
  if (token && options.headers) {
    (options.headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  
  // Ensure credentials are included for cookies
  options.credentials = 'include';
  
  // Make the request
  let response = await fetch(url, options);
  
  // If 401 and not already retrying, attempt token refresh
  if (response.status === 401 && !options._retry) {
    console.log('Access token expired, attempting refresh...');
    
    const newToken = await refreshAccessToken();
    
    if (newToken) {
      console.log('Token refreshed successfully, retrying request...');
      
      // Retry the original request with new token
      options._retry = true;
      
      if (options.headers) {
        (options.headers as Record<string, string>)['Authorization'] = `Bearer ${newToken}`;
      }
      
      response = await fetch(url, options);
    } else {
      // Refresh failed, redirect to login
      console.error('Token refresh failed, redirecting to login...');
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  }
  
  return response;
}

/**
 * Setup global fetch interceptor (if needed for other libraries)
 * 
 * This wraps the native fetch to add auto-refresh behavior globally
 * Use with caution - prefer fetchWithRefresh for explicit control
 */
export function setupGlobalFetchInterceptor() {
  // Store original fetch for potential restore
  const _originalFetch = window.fetch;
  
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    return fetchWithRefresh(
      typeof input === 'string' ? input : input.toString(),
      init
    );
  };
  
  console.log('Global fetch interceptor installed');
  
  // Return cleanup function
  return () => {
    window.fetch = _originalFetch;
  };
}
