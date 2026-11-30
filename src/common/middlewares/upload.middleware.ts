import multer from "multer"
import { storage } from "../../config/cloudinaryStorage.js";

export const upload = multer({
  storage,

   fileFilter: (_req, file, cb) => {
    const allowedTypes = [ "image/jpeg", "image/png", "image/webp" ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }

    cb(new Error("Only JPEG, PNG and WEBP images are allowed"));
  },
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});