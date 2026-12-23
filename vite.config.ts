import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiBaseUrl = (env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

  return {
    plugins: [
      react(),
      // When no external backend URL is configured, return a clean 503 JSON
      // for /api requests instead of triggering proxy ECONNREFUSED errors.
      ...(!apiBaseUrl
        ? [
            {
              name: 'api-offline-handler',
              configureServer(server: {
                middlewares: {
                  use: (
                    path: string,
                    handler: (
                      _req: unknown,
                      res: {
                        statusCode: number;
                        setHeader: (name: string, value: string) => void;
                        end: (body: string) => void;
                      }
                    ) => void
                  ) => void;
                };
              }) {
                server.middlewares.use('/api', (_req, res) => {
                  res.statusCode = 503;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(
                    JSON.stringify({
                      success: false,
                      offline: true,
                      message: 'External backend server is not configured.',
                    })
                  );
                });
              },
            },
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      ...(apiBaseUrl
        ? {
            proxy: {
              '/api': {
                target: apiBaseUrl,
                changeOrigin: true,
                secure: false,
              },
            },
          }
        : {}),
    },
  };
});
