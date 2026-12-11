export function handleUploadError(error, req, res, next) {
    if (!error) {
        return next();
    }

    const isFileTooLarge = error instanceof multer.MulterError
        && error.code === "LIMIT_FILE_SIZE";

    return res.status(isFileTooLarge ? 413 : 400).json({
        success: false,
        message: isFileTooLarge
            ? "Food video must be 25 MB or smaller"
            : error.message,
    });
}
