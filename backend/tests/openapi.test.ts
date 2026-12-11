import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  extractExpressRoutes,
  findUndocumentedRoutes,
} from '../src/openapi/routeIntrospector';
import { createTestContext, TestContext } from './helpers/testApp';

describe('OpenAPI 3 Spec & Swagger UI (/api/docs)', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  it('serves Swagger UI at /api/docs and OpenAPI 3.0 spec JSON at /api/docs.json', async () => {
    const uiRes = await request(ctx.app).get('/api/docs/').redirects(1);
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toMatch(/swagger-ui/i);

    const specRes = await request(ctx.app).get('/api/docs.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toMatch(/^3\.0\./);
    expect(specRes.body.info.title).toBe('EventPulse API');
    expect(specRes.body.components?.schemas?.ErrorEnvelope).toBeDefined();
    expect(specRes.body.components?.securitySchemes?.bearerAuth).toBeDefined();
  });

  it('documents every route registered in the Express router without missing paths or methods', async () => {
    const specRes = await request(ctx.app).get('/api/docs.json');
    expect(specRes.status).toBe(200);

    const discoveredRoutes = extractExpressRoutes(ctx.app);
    expect(discoveredRoutes.length).toBeGreaterThanOrEqual(12);

    const undocumented = findUndocumentedRoutes(ctx.app, specRes.body);
    expect(undocumented).toEqual([]);
  });

  it('fails drift detection if a route exists in the Express router but not in the OpenAPI spec', async () => {
    const specRes = await request(ctx.app).get('/api/docs.json');
    ctx.app.get('/api/undocumented-probe', (_req, res) => {
      res.json({ ok: true });
    });

    const undocumented = findUndocumentedRoutes(ctx.app, specRes.body);
    expect(undocumented).toContain('GET /api/undocumented-probe');
  });
});
