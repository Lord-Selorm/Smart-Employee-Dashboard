class ApiResponse {
  constructor(statusCode, data, message = 'Success') {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400;
  }

  // Success response (200)
  static success(data, message = 'Operation successful') {
    return new ApiResponse(200, data, message);
  }

  // Created response (201)
  static created(data, message = 'Resource created successfully') {
    return new ApiResponse(201, data, message);
  }

  // No content response (204)
  static noContent(message = 'No content') {
    return new ApiResponse(204, null, message);
  }

  // Bad request response (400)
  static badRequest(message = 'Bad request') {
    return new ApiResponse(400, null, message);
  }

  // Unauthorized response (401)
  static unauthorized(message = 'Unauthorized') {
    return new ApiResponse(401, null, message);
  }

  // Forbidden response (403)
  static forbidden(message = 'Forbidden') {
    return new ApiResponse(403, null, message);
  }

  // Not found response (404)
  static notFound(message = 'Resource not found') {
    return new ApiResponse(404, null, message);
  }

  // Conflict response (409)
  static conflict(message = 'Resource already exists') {
    return new ApiResponse(409, null, message);
  }

  // Validation error response (422)
  static validationError(errors, message = 'Validation failed') {
    return new ApiResponse(422, { errors }, message);
  }

  // Server error response (500)
  static serverError(message = 'Internal server error') {
    return new ApiResponse(500, null, message);
  }

  // Send response
  send(res) {
    return res.status(this.statusCode).json({
      success: this.success,
      message: this.message,
      data: this.data
    });
  }
}

// Response handler middleware
const responseHandler = (req, res, next) => {
  // Add response methods to res object
  res.apiSuccess = (data, message = 'Operation successful') => {
    return ApiResponse.success(data, message).send(res);
  };

  res.apiCreated = (data, message = 'Resource created successfully') => {
    return ApiResponse.created(data, message).send(res);
  };

  res.apiNoContent = (message = 'No content') => {
    return ApiResponse.noContent(message).send(res);
  };

  res.apiBadRequest = (message = 'Bad request') => {
    return ApiResponse.badRequest(message).send(res);
  };

  res.apiUnauthorized = (message = 'Unauthorized') => {
    return ApiResponse.unauthorized(message).send(res);
  };

  res.apiForbidden = (message = 'Forbidden') => {
    return ApiResponse.forbidden(message).send(res);
  };

  res.apiNotFound = (message = 'Resource not found') => {
    return ApiResponse.notFound(message).send(res);
  };

  res.apiConflict = (message = 'Resource already exists') => {
    return ApiResponse.conflict(message).send(res);
  };

  res.apiValidationError = (errors, message = 'Validation failed') => {
    return ApiResponse.validationError(errors, message).send(res);
  };

  res.apiServerError = (message = 'Internal server error') => {
    return ApiResponse.serverError(message).send(res);
  };

  next();
};

module.exports = {
  ApiResponse,
  responseHandler
};
