import axios from 'axios';

const getClient = () => {
  const baseURL = process.env.COCKTAILDB_API_BASE_URL || 'http://192.168.1.92:7777/cocktaildb';
  return axios.create({
    baseURL,
    timeout: 5000,
    headers: {
      'Content-Type': 'application/json'
    }
  });
};

export const cocktaildbClient = {
  async get(url, config = {}) {
    const client = getClient();
    try {
      const response = await client.get(url, config);
      return response.data;
    } catch (error) {
      console.error(`Upstream API GET error on ${url}:`, error.message);
      throw error;
    }
  },

  async post(url, data, config = {}) {
    const client = getClient();
    try {
      const response = await client.post(url, data, config);
      return response.data;
    } catch (error) {
      console.error(`Upstream API POST error on ${url}:`, error.message);
      throw error;
    }
  }
};
