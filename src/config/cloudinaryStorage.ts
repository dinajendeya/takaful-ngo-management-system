import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary from "./cloudinary.js";

export const storage = new CloudinaryStorage({
  cloudinary,
    params: async () => ({
    folder: "takaful/users",
    format: "png",
    public_id: Date.now().toString(),
  }),
});