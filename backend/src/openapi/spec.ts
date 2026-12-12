import { Express } from 'express';
import { extractExpressRoutes } from './routeIntrospector';

interface OperationSpec {
  tags: string[];
  summary: string;
  security?: Array<Record<string, string[]>>;
  parameters?: Array<Record<string, unknown>>;
  requestBody?: Record<string, unknown>;
  responses: Record<string, unknown>;
}

const errorRef = { $ref: '#/components/schemas/ErrorEnvelope' };

const OPERATION_METADATA: Record<string, OperationSpec> = {
  'GET /api/health': {
    tags: ['System'],
    summary: 'Health check endpoint verifying SQLite database connectivity',
    responses: {
      '200': {
        description: 'Service and database are healthy',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'ok' },
                database: { type: 'string', example: 'ok' },
              },
            },
          },
        },
      },
      '503': {
        description: 'Database is unreachable',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                status: { type: 'string', example: 'error' },
                database: { type: 'string', example: 'unreachable' },
              },
            },
          },
        },
      },
    },
  },
  'GET /api/docs': {
    tags: ['System'],
    summary: 'Interactive Swagger UI documentation',
    responses: {
      '200': { description: 'Swagger UI HTML page' },
    },
  },
  'GET /api/docs.json': {
    tags: ['System'],
    summary: 'OpenAPI 3.0 specification JSON',
    responses: {
      '200': { description: 'OpenAPI 3.0.3 JSON document' },
    },
  },
  'POST /api/auth/register': {
    tags: ['Auth'],
    summary: 'Register a new standard user account',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['name', 'email', 'password'],
            properties: {
              name: { type: 'string', example: 'Alex Rivera' },
              email: { type: 'string', format: 'email', example: 'alex@example.com' },
              password: { type: 'string', minLength: 6, example: 'Password123!' },
            },
          },
        },
      },
    },
    responses: {
      '201': {
        description: 'User registered with JWT token',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
      },
      '400': { description: 'Validation error', content: { 'application/json': { schema: errorRef } } },
      '409': { description: 'EMAIL_TAKEN', content: { 'application/json': { schema: errorRef } } },
      '429': { description: 'RATE_LIMIT_EXCEEDED', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'POST /api/auth/login': {
    tags: ['Auth'],
    summary: 'Log in with email and password to obtain a JWT',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email' },
              password: { type: 'string' },
            },
          },
        },
      },
    },
    responses: {
      '200': {
        description: 'Authenticated with JWT token',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } },
      },
      '400': { description: 'Validation error', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'INVALID_CREDENTIALS', content: { 'application/json': { schema: errorRef } } },
      '429': { description: 'RATE_LIMIT_EXCEEDED or ACCOUNT_LOCKED', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/auth/me': {
    tags: ['Auth'],
    summary: 'Get authenticated user profile',
    security: [{ bearerAuth: [] }],
    responses: {
      '200': {
        description: 'Current user profile',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: { user: { $ref: '#/components/schemas/User' } },
            },
          },
        },
      },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'USER_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'POST /api/auth/admins': {
    tags: ['Auth'],
    summary: 'Create credentials for another Admin (Admin only)',
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['name', 'email', 'password'],
            properties: {
              name: { type: 'string' },
              email: { type: 'string', format: 'email' },
              password: { type: 'string', minLength: 6 },
            },
          },
        },
      },
    },
    responses: {
      '201': {
        description: 'Admin user created',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: { user: { $ref: '#/components/schemas/User' } },
            },
          },
        },
      },
      '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '409': { description: 'EMAIL_TAKEN', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/events': {
    tags: ['Events'],
    summary: 'List upcoming events with pagination and sorting',
    security: [{ bearerAuth: [] }],
    parameters: [
      { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
      { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
      { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['dateTime', 'ticketPrice', 'name', 'seatsAvailable'], default: 'dateTime' } },
      { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'asc' } },
      { name: 'includePast', in: 'query', schema: { type: 'boolean', default: false } },
      { name: 'hideSoldOut', in: 'query', schema: { type: 'boolean', default: false } },
    ],
    responses: {
      '200': {
        description: 'Paginated event list',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/PaginatedEventsResponse' } } },
      },
      '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/events/search': {
    tags: ['Events'],
    summary: 'Search events by name, venue, category, date range, or price range with pagination & sorting',
    security: [{ bearerAuth: [] }],
    parameters: [
      { name: 'name', in: 'query', schema: { type: 'string' } },
      { name: 'venue', in: 'query', schema: { type: 'string' } },
      { name: 'category', in: 'query', schema: { type: 'string' }, description: 'Single category or comma-separated categories (e.g. concert,sports)' },
      { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
      { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
      { name: 'minPrice', in: 'query', schema: { type: 'number', minimum: 0 } },
      { name: 'maxPrice', in: 'query', schema: { type: 'number', minimum: 0 } },
      { name: 'hideSoldOut', in: 'query', schema: { type: 'boolean', default: false } },
      { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
      { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
      { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['dateTime', 'ticketPrice', 'name', 'seatsAvailable'], default: 'dateTime' } },
      { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'asc' } },
    ],
    responses: {
      '200': {
        description: 'Filtered paginated event list',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/PaginatedEventsResponse' } } },
      },
      '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/events/{id}': {
    tags: ['Events'],
    summary: 'Get a single event by ID',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    responses: {
      '200': { description: 'Event details' },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'EVENT_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/events/{id}/price-history': {
    tags: ['Events'],
    summary: 'Get audit price history for an event (Admin only)',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    responses: {
      '200': {
        description: 'Chronological list of event price changes',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                priceHistory: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PriceHistoryEntry' },
                },
              },
            },
          },
        },
      },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'EVENT_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'POST /api/events': {
    tags: ['Events'],
    summary: 'Create a new event (Admin only)',
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: { 'application/json': { schema: { $ref: '#/components/schemas/EventInput' } } },
    },
    responses: {
      '201': { description: 'Event created' },
      '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '409': { description: 'EVENT_CODE_TAKEN', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'PUT /api/events/{id}': {
    tags: ['Events'],
    summary: 'Update an event (Admin only)',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    requestBody: {
      required: true,
      content: { 'application/json': { schema: { $ref: '#/components/schemas/EventInput' } } },
    },
    responses: {
      '200': { description: 'Event updated' },
      '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'EVENT_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
      '409': { description: 'EVENT_CODE_TAKEN', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'DELETE /api/events/{id}': {
    tags: ['Events'],
    summary: 'Delete an event (Admin only)',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    responses: {
      '200': { description: 'Event deleted' },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'EVENT_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'POST /api/events/{id}/book': {
    tags: ['Bookings'],
    summary: 'Book tickets for an upcoming event atomically',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['tickets'],
            properties: {
              tickets: { type: 'integer', minimum: 1, example: 2 },
              expectedPrice: {
                type: 'number',
                minimum: 0,
                description: 'Optional stale-price checkout guard; returns 409 PRICE_CHANGED if mismatched',
              },
            },
          },
        },
      },
    },
    responses: {
      '201': { description: 'Booking confirmed' },
      '400': { description: 'VALIDATION_ERROR, INSUFFICIENT_SEATS, or EVENT_ALREADY_STARTED', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'EVENT_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
      '409': { description: 'PRICE_CHANGED', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'POST /api/events/{id}/add-seats': {
    tags: ['Bookings'],
    summary: 'Add seats to an event (Admin only)',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['seats'],
            properties: { seats: { type: 'integer', minimum: 1, example: 50 } },
          },
        },
      },
    },
    responses: {
      '200': { description: 'Seats added' },
      '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'EVENT_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/bookings/me': {
    tags: ['Bookings'],
    summary: 'List bookings belonging to the authenticated user',
    security: [{ bearerAuth: [] }],
    responses: {
      '200': { description: 'List of user bookings with event and ticketCode details' },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/bookings/{id}': {
    tags: ['Bookings'],
    summary: 'Get a single booking and digital ticket owned by the authenticated user',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    responses: {
      '200': { description: 'Full booking and ticket details including ticketCode' },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'BOOKING_FORBIDDEN', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'BOOKING_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'POST /api/bookings/{id}/cancel': {
    tags: ['Bookings'],
    summary: 'Cancel an active booking owned by the current user before event start',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    responses: {
      '200': { description: 'Booking cancelled and seats restored' },
      '400': { description: 'BOOKING_ALREADY_CANCELLED or EVENT_ALREADY_STARTED', content: { 'application/json': { schema: errorRef } } },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'BOOKING_FORBIDDEN', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'BOOKING_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
      '409': { description: 'TICKET_ALREADY_CHECKED_IN', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'GET /api/tickets/{code}': {
    tags: ['Tickets'],
    summary: 'Look up and verify a booking summary by unique ticket code (Admin only)',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string', example: 'EVT-ABCD-2345' } }],
    responses: {
      '200': { description: 'Ticket verification status (VALID, CANCELLED, ALREADY_CHECKED_IN) and booking summary' },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'TICKET_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
      '429': { description: 'RATE_LIMIT_EXCEEDED', content: { 'application/json': { schema: errorRef } } },
    },
  },
  'POST /api/tickets/{code}/check-in': {
    tags: ['Tickets'],
    summary: 'Check in a confirmed ticket atomically (Admin only)',
    security: [{ bearerAuth: [] }],
    parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string', example: 'EVT-ABCD-2345' } }],
    responses: {
      '200': { description: 'Ticket marked checked in cleanly' },
      '401': { description: 'UNAUTHORIZED', content: { 'application/json': { schema: errorRef } } },
      '403': { description: 'ADMIN_REQUIRED', content: { 'application/json': { schema: errorRef } } },
      '404': { description: 'TICKET_NOT_FOUND', content: { 'application/json': { schema: errorRef } } },
      '409': { description: 'TICKET_CANCELLED or ALREADY_CHECKED_IN', content: { 'application/json': { schema: errorRef } } },
      '429': { description: 'RATE_LIMIT_EXCEEDED', content: { 'application/json': { schema: errorRef } } },
    },
  },
};

/**
 * Generates an OpenAPI 3.0.3 specification directly from routes registered in the live Express app.
 */
export function generateOpenApiSpec(app: Express): Record<string, unknown> {
  const routes = extractExpressRoutes(app);
  const paths: Record<string, Record<string, OperationSpec>> = {};

  for (const route of routes) {
    const key = `${route.method} ${route.openApiPath}`;
    const operation = OPERATION_METADATA[key];
    if (!operation) continue;

    if (!paths[route.openApiPath]) {
      paths[route.openApiPath] = {};
    }
    paths[route.openApiPath][route.method.toLowerCase()] = operation;
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'EventPulse API',
      version: '1.0.0',
      description: 'RESTful API for Event Ticket Booking System',
    },
    servers: [{ url: '/' }],
    paths,
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        ErrorEnvelope: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message', 'details'],
              properties: {
                code: { type: 'string', example: 'INSUFFICIENT_SEATS' },
                message: { type: 'string' },
                details: { type: 'object', nullable: true },
              },
            },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string' },
            role: { type: 'string', enum: ['USER', 'ADMIN'] },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        AuthResponse: {
          type: 'object',
          properties: {
            token: { type: 'string' },
            user: { $ref: '#/components/schemas/User' },
          },
        },
        PerformerInput: {
          type: 'object',
          required: ['name', 'role'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 100 },
            role: {
              type: 'string',
              enum: ['speaker', 'band', 'artist', 'performer', 'host', 'guest'],
            },
          },
        },
        Performer: {
          allOf: [
            { $ref: '#/components/schemas/PerformerInput' },
            {
              type: 'object',
              properties: {
                id: { type: 'string' },
                displayOrder: { type: 'integer', minimum: 0 },
              },
            },
          ],
        },
        EventInput: {
          type: 'object',
          required: ['eventCode', 'name', 'venue', 'category', 'dateTime', 'ticketPrice', 'seatsAvailable'],
          properties: {
            eventCode: { type: 'string' },
            name: { type: 'string' },
            venue: { type: 'string' },
            category: { type: 'string' },
            dateTime: { type: 'string', format: 'date-time' },
            ticketPrice: { type: 'number', minimum: 0 },
            markAsDiscount: { type: 'boolean', description: 'When decreasing price, retain prior price as crossed-out originalPrice' },
            seatsAvailable: { type: 'integer', minimum: 0 },
            description: { type: 'string', maxLength: 2000, nullable: true },
            address: { type: 'string', maxLength: 500, nullable: true },
            latitude: { type: 'number', minimum: -90, maximum: 90, nullable: true },
            longitude: { type: 'number', minimum: -180, maximum: 180, nullable: true },
            performers: {
              type: 'array',
              maxItems: 20,
              items: { $ref: '#/components/schemas/PerformerInput' },
            },
          },
        },
        EventUrgency: {
          type: 'object',
          properties: {
            level: { type: 'string', enum: ['sold_out', 'almost_gone', 'selling_fast', 'filling_up', 'none'] },
            label: { type: 'string', nullable: true },
            seatsLeft: { type: 'integer', minimum: 0 },
            soldPercent: { type: 'integer', minimum: 0, maximum: 100 },
            bookedLast24h: { type: 'integer', minimum: 0 },
          },
        },
        PriceHistoryEntry: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            eventId: { type: 'string' },
            oldPrice: { type: 'number' },
            newPrice: { type: 'number' },
            changedAt: { type: 'string', format: 'date-time' },
            changedBy: { type: 'string', nullable: true },
          },
        },
        Event: {
          allOf: [
            { $ref: '#/components/schemas/EventInput' },
            {
              type: 'object',
              properties: {
                id: { type: 'string' },
                price: { type: 'number', minimum: 0 },
                originalPrice: { type: 'number', nullable: true },
                discountPercent: { type: 'integer', nullable: true },
                urgency: { $ref: '#/components/schemas/EventUrgency' },
                startsInLabel: { type: 'string', nullable: true },
                performers: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Performer' },
                },
                createdAt: { type: 'string', format: 'date-time' },
                updatedAt: { type: 'string', format: 'date-time' },
              },
            },
          ],
        },
        PaginationMeta: {
          type: 'object',
          properties: {
            page: { type: 'integer' },
            limit: { type: 'integer' },
            total: { type: 'integer' },
            totalPages: { type: 'integer' },
          },
        },
        PaginatedEventsResponse: {
          type: 'object',
          properties: {
            events: {
              type: 'array',
              items: { $ref: '#/components/schemas/Event' },
            },
            pagination: { $ref: '#/components/schemas/PaginationMeta' },
          },
        },
      },
    },
  };
}
