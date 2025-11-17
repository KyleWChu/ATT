/**
 * API Client Service
 *
 * Axios-based API client for communicating with the backend.
 *
 * Base URL: http://localhost:3000 (development)
 *
 * TODO: Implement in Task #39
 */

import axios from 'axios';

const API_BASE_URL = 'http://localhost:3000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// TODO: Add request interceptor for JWT authentication
// TODO: Add error handling
// TODO: Implement API methods for:
//   - Auth (POST /auth)
//   - Groups (GET, POST, PUT, DELETE)
//   - Messages (GET, POST, PUT)
//   - Upload (POST /messages/upload)
