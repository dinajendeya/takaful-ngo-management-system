import multer from "multer";
import type { RequestHandler } from "express";
import { storage } from "../../config/cloudinaryStorage.js";
import { AppError } from "../utils/AppError.js";

const multerUpload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }

    cb(new AppError("Only JPEG, PNG and WEBP images are allowed", 400));
  },
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

export const upload = {
  single: (fieldName: string): RequestHandler => {
    const uploadSingle = multerUpload.single(fieldName);

    return (req, res, next) => {
      uploadSingle(req, res, (error?: unknown) => {
        if (!error) {
          next();
          return;
        }

        if (error instanceof AppError) {
          next(error);
          return;
        }

        if (error instanceof multer.MulterError) {
          next(new AppError(
            error.code === "LIMIT_FILE_SIZE"
              ? "File size must not exceed 5 MB"
              : "Invalid file upload",
            400,
          ));
          return;
        }

        next(error);
      });
    };
  },
};
