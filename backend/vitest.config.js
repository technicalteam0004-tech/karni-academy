import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      PORT: '5000',
      MONGO_URI: 'mongodb://127.0.0.1:27017/karni_academy_test',
      JWT_SECRET: 'test_only_secret_key_that_is_at_least_32_characters_long',
      FRONTEND_URL: 'http://localhost:5173',
    },
  },
});
