import { ApiError } from '../utils/ApiError.js';

/**
 * Reusable Zod validation middleware for Express routes.
 * Pass any combination of { body, params, query } Zod schemas.
 */
export const validate = (schemas) => (req, _res, next) => {
  const validationErrors = [];

  for (const key of ['body', 'params', 'query']) {
    if (!schemas[key]) continue;

    const result = schemas[key].safeParse(req[key]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        validationErrors.push({
          location: key,
          field: issue.path.join('.'),
          message: issue.message,
        });
      }
    } else {
      req[key] = result.data;
    }
  }

  if (validationErrors.length > 0) {
    return next(new ApiError(400, 'Validation failed', validationErrors));
  }

  return next();
};
