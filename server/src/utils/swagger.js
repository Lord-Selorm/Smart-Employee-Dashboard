const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const path = require('path');
const fs = require('fs');
const packageJson = require('../../../package.json');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// API Information
const API_VERSION = '1.0.0';
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api';

// Swagger definition
const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Employee Dashboard API',
    version: API_VERSION,
    description: 'API documentation for the Employee Dashboard application',
    contact: {
      name: 'Support',
      email: 'support@employeedashboard.com',
    },
    license: {
      name: 'MIT',
      url: 'https://opensource.org/licenses/MIT',
    },
  },
  servers: [
    {
      url: API_BASE_URL,
      description: 'Development server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          _id: {
            type: 'string',
            description: 'The auto-generated ID of the user',
            example: '5f8d04b3ab35de3f3427d9f3',
          },
          name: {
            type: 'string',
            description: 'Full name of the user',
            example: 'John Doe',
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'User email address',
            example: 'john@example.com',
          },
          role: {
            type: 'string',
            enum: ['employee', 'manager', 'admin'],
            description: 'User role',
            example: 'employee',
          },
          employeeId: {
            type: 'string',
            description: 'Employee ID',
            example: 'EMP001',
          },
          department: {
            type: 'string',
            description: 'Department name',
            example: 'Engineering',
          },
          position: {
            type: 'string',
            description: 'Job position',
            example: 'Senior Developer',
          },
          phone: {
            type: 'string',
            description: 'Contact number',
            example: '1234567890',
          },
          address: {
            type: 'string',
            description: 'Physical address',
            example: '123 Main St, City',
          },
          dateOfBirth: {
            type: 'string',
            format: 'date',
            description: 'Date of birth',
            example: '1990-01-01',
          },
          dateOfJoining: {
            type: 'string',
            format: 'date',
            description: 'Date of joining the company',
            example: '2020-01-01',
          },
          isActive: {
            type: 'boolean',
            description: 'Account status',
            default: true,
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            description: 'Account creation timestamp',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            description: 'Last update timestamp',
          },
        },
      },
      Attendance: {
        type: 'object',
        properties: {
          _id: {
            type: 'string',
            description: 'The auto-generated ID of the attendance record',
            example: '5f8d04b3ab35de3f3427d9f4',
          },
          employee: {
            type: 'string',
            description: 'Reference to User ID',
            example: '5f8d04b3ab35de3f3427d9f3',
          },
          date: {
            type: 'string',
            format: 'date',
            description: 'Attendance date',
            example: '2023-01-15',
          },
          checkIn: {
            type: 'string',
            format: 'date-time',
            description: 'Check-in time',
            example: '2023-01-15T09:00:00.000Z',
          },
          checkOut: {
            type: 'string',
            format: 'date-time',
            description: 'Check-out time',
            example: '2023-01-15T17:30:00.000Z',
          },
          status: {
            type: 'string',
            enum: ['present', 'absent', 'late', 'half-day', 'on-leave'],
            description: 'Attendance status',
            example: 'present',
          },
          hoursWorked: {
            type: 'number',
            description: 'Total hours worked in minutes',
            example: 510, // 8.5 hours
          },
          notes: {
            type: 'string',
            description: 'Additional notes',
            example: 'Worked from home',
          },
          isApproved: {
            type: 'boolean',
            description: 'Approval status',
            default: false,
          },
          approvedBy: {
            type: 'string',
            description: 'Reference to User ID who approved',
            example: '5f8d04b3ab35de3f3427d9f5',
          },
          ipAddress: {
            type: 'string',
            format: 'ipv4',
            description: 'IP address of the device used for check-in/out',
            example: '192.168.1.1',
          },
          location: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: ['Point'],
                default: 'Point',
              },
              coordinates: {
                type: 'array',
                items: {
                  type: 'number',
                },
                example: [77.5946, 12.9716], // [longitude, latitude]
              },
              address: {
                type: 'string',
                example: '123 Main St, City, Country',
              },
            },
          },
        },
      },
      Error: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false,
          },
          message: {
            type: 'string',
            example: 'Error message',
          },
          error: {
            type: 'object',
            properties: {
              statusCode: {
                type: 'number',
                example: 400,
              },
              message: {
                type: 'string',
                example: 'Detailed error message',
              },
              stack: {
                type: 'string',
                example: 'Error stack trace (in development)',
              },
            },
          },
        },
      },
    },
    parameters: {
      userId: {
        name: 'id',
        in: 'path',
        description: 'User ID',
        required: true,
        schema: {
          type: 'string',
        },
      },
      attendanceId: {
        name: 'id',
        in: 'path',
        description: 'Attendance record ID',
        required: true,
        schema: {
          type: 'string',
        },
      },
      page: {
        name: 'page',
        in: 'query',
        description: 'Page number',
        required: false,
        schema: {
          type: 'integer',
          default: 1,
        },
      },
      limit: {
        name: 'limit',
        in: 'query',
        description: 'Number of items per page',
        required: false,
        schema: {
          type: 'integer',
          default: 10,
          maximum: 100,
        },
      },
      sort: {
        name: 'sort',
        in: 'query',
        description: 'Sort by field (prefix with - for descending)',
        required: false,
        schema: {
          type: 'string',
          example: '-createdAt',
        },
      },
      fields: {
        name: 'fields',
        in: 'query',
        description: 'Fields to include (comma-separated)',
        required: false,
        schema: {
          type: 'string',
          example: 'name,email,role',
        },
      },
    },
    responses: {
      UnauthorizedError: {
        description: 'Unauthorized - Authentication token is missing or invalid',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/Error',
            },
            example: {
              success: false,
              message: 'Not authorized to access this route',
              error: {
                statusCode: 401,
                message: 'Not authorized to access this route',
              },
            },
          },
        },
      },
      ForbiddenError: {
        description: 'Forbidden - User does not have permission',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/Error',
            },
            example: {
              success: false,
              message: 'Not authorized to perform this action',
              error: {
                statusCode: 403,
                message: 'Not authorized to perform this action',
              },
            },
          },
        },
      },
      NotFoundError: {
        description: 'Resource not found',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/Error',
            },
            example: {
              success: false,
              message: 'Resource not found',
              error: {
                statusCode: 404,
                message: 'Resource not found',
              },
            },
          },
        },
      },
      ValidationError: {
        description: 'Validation error',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/Error',
            },
            example: {
              success: false,
              message: 'Validation failed',
              error: {
                statusCode: 422,
                message: 'Validation failed',
                errors: [
                  {
                    field: 'email',
                    message: 'Please include a valid email',
                  },
                ],
              },
            },
          },
        },
      },
    },
  },
  security: [
    {
      bearerAuth: [],
    },
  ],
};

// Options for the swagger docs
const options = {
  swaggerDefinition,
  // Paths to files containing OpenAPI definitions
  apis: [
    path.join(__dirname, '../routes/*.js'),
    path.join(__dirname, '../models/*.js'),
  ],
};

// Initialize swagger-jsdoc
const swaggerSpec = swaggerJsdoc(options);

// Function to serve Swagger UI
const serveSwaggerUI = (app, route = '/api-docs') => {
  // Serve Swagger UI
  app.use(route, swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  
  // Serve Swagger JSON
  app.get(`${route}-json`, (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
  
  console.log(`Swagger UI available at http://localhost:${process.env.PORT || 5000}${route}`);
};

// Function to generate Swagger JSON file
const generateSwaggerFile = (outputFile = 'swagger.json') => {
  const outputPath = path.join(__dirname, '../../', outputFile);
  fs.writeFileSync(outputPath, JSON.stringify(swaggerSpec, null, 2));
  console.log(`Swagger JSON generated at: ${outputPath}`);
  return outputPath;
};

module.exports = {
  swaggerSpec,
  serveSwaggerUI,
  generateSwaggerFile,
};
