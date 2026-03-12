import Joi from "joi";

/*
  WHY separate validation file instead of validating in the controller?
  - Single Responsibility: controller handles business logic, this file handles input rules
  - Reusable: same schema can be used in tests, other routes
  - Easier to update rules without touching controller logic
*/

export const registerSchema = Joi.object({
  username: Joi.string().min(3).max(30).trim().required().messages({
    "string.min": "Username must be at least 3 characters",
    "string.max": "Username cannot exceed 30 characters",
    "any.required": "Username is required",
  }),

  email: Joi.string().email().lowercase().required().messages({
    "string.email": "Please provide a valid email address",
    "any.required": "Email is required",
  }),

  password: Joi.string().min(6).required().messages({
    "string.min": "Password must be at least 6 characters",
    "any.required": "Password is required",
  }),

  phone: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .optional()
    .messages({
      "string.pattern.base": "Phone must be a valid 10-digit number",
    }),

  role: Joi.string().valid("rescuer", "ngo").default("rescuer").messages({
    "any.only": "Role must be either rescuer or ngo",
  }),

  // WHY conditional validation?
  // orgName is only required when role is 'ngo' — no point enforcing it for individual rescuers
  orgName: Joi.when("role", {
    is: "ngo",
    then: Joi.string().min(2).required().messages({
      "any.required": "Organization name is required for NGO accounts",
    }),
    otherwise: Joi.string().optional().allow("", null),
  }),

  orgWebsite: Joi.string().uri().optional().allow("", null).messages({
    "string.uri": "Please provide a valid URL (e.g. https://example.com)",
  }),
});

export const loginSchema = Joi.object({
  email: Joi.string().email().lowercase().required().messages({
    "string.email": "Please provide a valid email address",
    "any.required": "Email is required",
  }),

  password: Joi.string().required().messages({
    "any.required": "Password is required",
  }),
});