const Joi = require('joi');
const { ErrorResponse } = require('./errorResponse');

// Validation middleware
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error } = schema.validate(req[property], {
      abortEarly: false, // Return all validation errors, not just the first one
      allowUnknown: true, // Allow unknown keys that will be ignored
      stripUnknown: true // Remove unknown elements from arrays and objects
    });

    if (error) {
      // Format Joi validation errors
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message.replace(/\"/g, '') // Remove quotes from error messages
      }));

      return next(new ErrorResponse('Validation failed', 422, { errors }));
    }

    // Replace req.body with the validated value
    if (property === 'body') {
      req.body = schema.validate(req.body).value;
    }

    next();
  };
};

// Common validation schemas
const schemas = {
  auth: {
    register: Joi.object({
      name: Joi.string().min(2).max(50).required(),
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
      role: Joi.string().valid('employee', 'manager', 'admin'),
      employeeId: Joi.string().required(),
      department: Joi.string().required(),
      position: Joi.string().required(),
      phone: Joi.string().pattern(/^[0-9]{10,15}$/),
      address: Joi.string(),
      dateOfBirth: Joi.date(),
      dateOfJoining: Joi.date().default(Date.now),
      isActive: Joi.boolean().default(true)
    }),

    login: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().required()
    }),

    forgotPassword: Joi.object({
      email: Joi.string().email().required()
    }),

    resetPassword: Joi.object({
      password: Joi.string().min(6).required(),
      confirmPassword: Joi.string().valid(Joi.ref('password')).required()
    }),

    updateDetails: Joi.object({
      name: Joi.string().min(2).max(50),
      email: Joi.string().email(),
      phone: Joi.string().pattern(/^[0-9]{10,15}$/),
      address: Joi.string(),
      dateOfBirth: Joi.date(),
      dateOfJoining: Joi.date()
    }),

    updatePassword: Joi.object({
      currentPassword: Joi.string().required(),
      newPassword: Joi.string().min(6).required(),
      confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required()
    })
  },

  employee: {
    create: Joi.object({
      name: Joi.string().min(2).max(50).required(),
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
      role: Joi.string().valid('employee', 'manager').default('employee'),
      employeeId: Joi.string().required(),
      department: Joi.string().required(),
      position: Joi.string().required(),
      phone: Joi.string().pattern(/^[0-9]{10,15}$/),
      address: Joi.string(),
      dateOfBirth: Joi.date(),
      dateOfJoining: Joi.date().default(Date.now),
      isActive: Joi.boolean().default(true)
    }),

    update: Joi.object({
      name: Joi.string().min(2).max(50),
      email: Joi.string().email(),
      role: Joi.string().valid('employee', 'manager'),
      employeeId: Joi.string(),
      department: Joi.string(),
      position: Joi.string(),
      phone: Joi.string().pattern(/^[0-9]{10,15}$/),
      address: Joi.string(),
      dateOfBirth: Joi.date(),
      dateOfJoining: Joi.date(),
      isActive: Joi.boolean()
    })
  },

  attendance: {
    create: Joi.object({
      employee: Joi.string().required(),
      date: Joi.date().required(),
      checkIn: Joi.date(),
      checkOut: Joi.date(),
      status: Joi.string().valid('present', 'absent', 'late', 'half-day', 'on-leave'),
      notes: Joi.string(),
      ipAddress: Joi.string(),
      location: Joi.object({
        type: Joi.string().valid('Point'),
        coordinates: Joi.array().items(Joi.number()).length(2),
        address: Joi.string()
      })
    }),

    update: Joi.object({
      checkIn: Joi.date(),
      checkOut: Joi.date(),
      status: Joi.string().valid('present', 'absent', 'late', 'half-day', 'on-leave'),
      notes: Joi.string(),
      isApproved: Joi.boolean()
    }),

    checkIn: Joi.object({
      notes: Joi.string(),
      location: Joi.object({
        type: Joi.string().valid('Point'),
        coordinates: Joi.array().items(Joi.number()).length(2),
        address: Joi.string()
      })
    }),

    checkOut: Joi.object({
      notes: Joi.string()
    })
  },

  report: {
    generate: Joi.object({
      startDate: Joi.date(),
      endDate: Joi.date(),
      department: Joi.string(),
      status: Joi.string().valid('present', 'absent', 'late', 'half-day', 'on-leave'),
      format: Joi.string().valid('json', 'csv', 'excel')
    })
  }
};

module.exports = {
  validate,
  schemas
};
