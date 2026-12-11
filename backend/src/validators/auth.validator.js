import { body, validationResult } from "express-validator";

export const registerUserValidator = [
    body("name")
        .exists({ values: "falsy" }).withMessage("name is required").bail()
        .isString().withMessage("Name must be a string").bail()
        .trim()
        .notEmpty().withMessage("name is required").bail()
        .isLength({ min: 3, max: 30 }).withMessage("Name length must be between 3 and 30 characters"),

    body("email")
        .exists({ values: "falsy" }).withMessage("email is required").bail()
        .isString().withMessage("email must be a string").bail()
        .trim()
        .notEmpty().withMessage("email is required").bail()
        .isEmail().withMessage("Invalid email"),

    body("password")
        .exists({ values: "falsy" }).withMessage("password is required").bail()
        .isString().withMessage("password must be a string").bail()
        .isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),

    body("mobilenumber")
        .exists({ values: "falsy" }).withMessage("mobilenumber is required").bail()
        .isString().withMessage("mobilenumber must be a string").bail()
        .trim()
        .notEmpty().withMessage("mobilenumber is required").bail(),

    body("address")
        .exists({ values: "falsy" }).withMessage("address is required").bail()
        .isString().withMessage("address must be a string").bail()
        .trim()
        .notEmpty().withMessage("address is required").bail()
        .isLength({ max: 500 }).withMessage("Address must be 500 characters or fewer"),

    body("location.lat")
        .exists().withMessage("location latitude is required").bail()
        .isFloat({ min: -90, max: 90 }).withMessage("location latitude must be between -90 and 90")
        .toFloat(),

    body("location.lng")
        .exists().withMessage("location longitude is required").bail()
        .isFloat({ min: -180, max: 180 }).withMessage("location longitude must be between -180 and 180")
        .toFloat(),

    (req, res, next) =>{
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next(); // all good → go to the controller
  }

  return res.status(400).json({
    success: false,
    errors: result.array().map((err) => ({
      field: err.path,
      message: err.msg,
    })),
  });}
];

export const loginUserValidator = [
   body("email")
        .exists({ values: "falsy" }).withMessage("email is required").bail()
        .isString().withMessage("email must be a string").bail()
        .trim()
        .notEmpty().withMessage("email is required").bail()
        .isEmail().withMessage("Invalid email"),

    body("password")
        .exists({ values: "falsy" }).withMessage("password is required").bail()
        .isString().withMessage("password must be a string").bail()
        .isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),

  (req, res, next) =>{
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next(); // all good → go to the controller
  }

  return res.status(400).json({
    success: false,
    errors: result.array().map((err) => ({
      field: err.path,
      message: err.msg,
    })),
  });}

]

export const registerSellerValidator = [
    body("name")
        .exists({ values: "falsy" }).withMessage("name is required").bail()
        .isString().withMessage("Name must be a string").bail()
        .trim()
        .notEmpty().withMessage("name is required").bail()
        .isLength({ min: 3, max: 30 }).withMessage("Name length must be between 3 and 30 characters"),

    body("email")
        .exists({ values: "falsy" }).withMessage("email is required").bail()
        .isString().withMessage("email must be a string").bail()
        .trim()
        .notEmpty().withMessage("email is required").bail()
        .isEmail().withMessage("Invalid email"),

    body("password")
        .exists({ values: "falsy" }).withMessage("password is required").bail()
        .isString().withMessage("password must be a string").bail()
        .isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),

    body("mobilenumber")
        .exists({ values: "falsy" }).withMessage("mobilenumber is required").bail()
        .isString().withMessage("mobilenumber must be a string").bail()
        .trim()
        .notEmpty().withMessage("mobilenumber is required"),

    body("restaurantname")
        .exists({ values: "falsy" }).withMessage("restaurantname is required").bail()
        .isString().withMessage("restaurantname must be a string").bail()
        .trim()
        .notEmpty().withMessage("restaurantname is required"),

    body("address")
        .exists({ values: "falsy" }).withMessage("address is required").bail()
        .isString().withMessage("address must be a string").bail()
        .trim()
        .notEmpty().withMessage("address is required").bail()
        .isLength({ max: 500 }).withMessage("Address must be 500 characters or fewer"),

    body("location.lat")
        .exists().withMessage("location latitude is required").bail()
        .isFloat({ min: -90, max: 90 }).withMessage("location latitude must be between -90 and 90")
        .toFloat(),

    body("location.lng")
        .exists().withMessage("location longitude is required").bail()
        .isFloat({ min: -180, max: 180 }).withMessage("location longitude must be between -180 and 180")
        .toFloat(),

    (req, res, next) => {
        const result = validationResult(req);

        if (result.isEmpty()) {
            return next();
        }

        return res.status(400).json({
            success: false,
            errors: result.array().map((err) => ({
                field: err.path,
                message: err.msg,
            })),
        });
    },
];

export const loginSellerValidator = [
   body("email")
        .exists({ values: "falsy" }).withMessage("email is required").bail()
        .isString().withMessage("email must be a string").bail()
        .trim()
        .notEmpty().withMessage("email is required").bail()
        .isEmail().withMessage("Invalid email"),

    body("password")
        .exists({ values: "falsy" }).withMessage("password is required").bail()
        .isString().withMessage("password must be a string").bail()
        .isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),

  (req, res, next) =>{
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next(); // all good → go to the controller
  }

  return res.status(400).json({
    success: false,
    errors: result.array().map((err) => ({
      field: err.path,
      message: err.msg,
    })),
  });}

]

