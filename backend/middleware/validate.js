import { validationResult } from 'express-validator';

// Reusable middleware to execute express-validator chains and return a clean, beginner-friendly error response
export function validate(validations) {
  return async (req, res, next) => {
    for (const validation of validations) {
      await validation.run(req);
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      // Return the first validation error message to match the existing API response shape
      return res.status(400).json({ message: errors.array()[0].msg });
    }

    next();
  };
}
