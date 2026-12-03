import { RequestHandler } from "express";
import crypto from "crypto";

const correlationId: RequestHandler = (req, res, next) => {
    const id = crypto.randomUUID();

    req.correlationId = id;

    res.setHeader("X-Correlation-Id", id);

    next();
};

export {
    correlationId
};