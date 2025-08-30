import {ApiError} from "../utils/ApiError.js";


export const verifyRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(new ApiError(401, "Unauthorized request"));
        }

        if (!allowedRoles.includes(req.user.role)) {
            return next(new ApiError(403, "Forbidden: Insufficient privileges"));
        }

        next();
    };
};
