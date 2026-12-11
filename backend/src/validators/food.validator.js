import { body, validationResult } from "express-validator";

export const foodValidator = [
    body("name")
        .exists({ values: "falsy" }).withMessage("name is required").bail()
        .isString().withMessage("name must be a string").bail()
        .trim()
        .notEmpty().withMessage("name is required").bail()
        .isLength({ min: 2, max: 100 }).withMessage("Name must be between 2 and 100 characters"),

    body("description")
        .optional({ values: "falsy" })
        .isString().withMessage("description must be a string").bail()
        .trim()
        .isLength({ max: 500 }).withMessage("Description must be 500 characters or fewer"),

    body("price")
        .exists({ values: "falsy" }).withMessage("price is required").bail()
        .isFloat({ gt: 0 }).withMessage("price must be a number greater than 0"),

    (req, res, next) => {
        const errors = validationResult(req);
        const validationErrors = errors.isEmpty()
            ? []
            : errors.array().map((error) => ({
                field: error.path,
                message: error.msg,
            }));

        if (!req.file) {
            validationErrors.push({
                field: "video",
                message: "video is required",
            });
        }

        if (validationErrors.length === 0) {
            return next();
        }

        return res.status(400).json({
            success: false,
            errors: validationErrors,
        });
    },
];

export const createFoodValidator = foodValidator;