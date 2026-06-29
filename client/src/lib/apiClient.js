const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

export const apiClient = {
  async request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    const config = {
      ...options,
      headers
    };

    if (options.body && typeof options.body === 'object') {
      config.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, config);
      
      // If HTTP error response (e.g. 500, 501, 404)
      if (!response.ok) {
        let errorMessage = `HTTP error! Status: ${response.status}`;
        try {
          const errBody = await response.json();
          errorMessage = errBody.error || errorMessage;
        } catch (_) {
          // If body is not JSON, ignore
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      
      // The BFF proxy normalizeResponse middleware returns { success, data, error }
      if (result && (result.success === false || result.success === 'false')) {
        throw new Error(result.error || 'Server request failed');
      }

      return result.data;
    } catch (error) {
      console.error(`API client request error on ${endpoint}:`, error.message);
      throw error;
    }
  },

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  },

  post(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'POST', body });
  }
};
