// creates an error with an HTTP status code attached
const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

// catches requests that matched no route
const notFound = (req, res, next) => {
    next(httpError(404, `Route ${req.method} ${req.originalUrl} not found`));
};

// turns every error into a JSON response with the right status code
const errorHandler = (err, req, res, next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    const message = status === 500 ? "Internal Server Error" : err.message;
    res.status(status).json({ error: message });
};

module.exports = { httpError, notFound, errorHandler };
