import { Express } from 'express';

export interface DiscoveredRoute {
  method: string;
  expressPath: string;
  openApiPath: string;
}

interface ExpressLayer {
  name?: string;
  route?: {
    path: string;
    methods: Record<string, boolean>;
  };
  regexp?: RegExp;
  handle?: {
    stack?: ExpressLayer[];
  };
}

function extractMountPrefix(regexp?: RegExp): string {
  if (!regexp) return '';
  const source = regexp.source;
  if (source === '^\\/?$' || source === '^\\/?(?=\\/|$)') return '';

  const cleaned = source
    .replace(/^\^/, '')
    .replace(/\\\/\?\(\?=\\\/\|\$\)$/, '')
    .replace(/\(\?=\\\/\|\$\)$/, '')
    .replace(/\\\//g, '/');

  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

function joinPaths(prefix: string, subPath: string): string {
  const cleanPrefix = prefix === '/' ? '' : prefix.replace(/\/+$/, '');
  const cleanSub = subPath === '/' ? '' : subPath.replace(/^\/+/, '');
  const combined = cleanSub ? `${cleanPrefix}/${cleanSub}` : cleanPrefix || '/';
  return combined.startsWith('/') ? combined : `/${combined}`;
}

export function toOpenApiPath(expressPath: string): string {
  return expressPath.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

function walkStack(stack: ExpressLayer[], prefix: string, results: DiscoveredRoute[]): void {
  for (const layer of stack) {
    if (layer.route) {
      const fullPath = joinPaths(prefix, layer.route.path);
      for (const [method, enabled] of Object.entries(layer.route.methods)) {
        if (!enabled || method === '_all') continue;
        results.push({
          method: method.toUpperCase(),
          expressPath: fullPath,
          openApiPath: toOpenApiPath(fullPath),
        });
      }
      continue;
    }

    if (layer.name === 'router' && layer.handle?.stack) {
      const mountPath = joinPaths(prefix, extractMountPrefix(layer.regexp));
      walkStack(layer.handle.stack, mountPath, results);
    }
  }
}

/**
 * Extracts all HTTP (method, path) endpoints registered in a live Express application.
 */
export function extractExpressRoutes(app: Express): DiscoveredRoute[] {
  const router = (app as unknown as { _router?: { stack?: ExpressLayer[] } })._router;
  if (!router?.stack) return [];

  const routes: DiscoveredRoute[] = [];
  walkStack(router.stack, '', routes);
  return routes;
}

export interface OpenApiSpecLike {
  paths?: Record<string, Record<string, unknown>>;
}

/**
 * Returns any registered Express route keys ("METHOD /path") missing from the OpenAPI spec.
 */
export function findUndocumentedRoutes(
  app: Express,
  spec: OpenApiSpecLike
): string[] {
  const paths = spec.paths ?? {};
  const missing: string[] = [];

  for (const route of extractExpressRoutes(app)) {
    // Ignore internal Swagger UI static/redirect sub-routes if any, but verify /api/docs and /api/docs.json
    if (route.openApiPath.startsWith('/api/docs') && route.openApiPath !== '/api/docs' && route.openApiPath !== '/api/docs.json') {
      continue;
    }

    const pathItem = paths[route.openApiPath];
    const operation = pathItem?.[route.method.toLowerCase()];
    if (!operation) {
      missing.push(`${route.method} ${route.openApiPath}`);
    }
  }

  return missing;
}
