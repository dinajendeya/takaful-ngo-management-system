import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { globalErrorHandler } from "../../../../src/common/middlewares/error-handler.js";

const { uploadBehavior } = vi.hoisted(() => ({
  uploadBehavior: { storageError: null as Error | null },
}));

vi.mock("../../../../src/config/cloudinaryStorage.js", () => ({
  storage: {
    _handleFile: (
      _req: unknown,
      file: { stream: NodeJS.ReadableStream },
      callback: (error?: Error | null, info?: { path: string }) => void,
    ) => {
      file.stream.on("end", () => {
        if (uploadBehavior.storageError) {
          callback(uploadBehavior.storageError);
          return;
        }
        callback(null, { path: "/uploaded/test.png" });
      });
      file.stream.resume();
    },
    _removeFile: (
      _req: unknown,
      _file: unknown,
      callback: (error?: Error | null) => void,
    ) => callback(null),
  },
}));

const { upload } = await import("../../../../src/common/middlewares/upload.middleware.js");

const app = express();
app.post("/upload", upload.single("file"), (_req, res) => res.status(201).json({ success: true }));
app.use(globalErrorHandler);

describe("upload middleware", () => {
  beforeEach(() => {
    uploadBehavior.storageError = null;
  });

  it("returns a standard 400 response for unsupported file types", async () => {
    const response = await request(app)
      .post("/upload")
      .attach("file", Buffer.from("not an image"), {
        filename: "image.gif",
        contentType: "image/gif",
      })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "Only JPEG, PNG and WEBP images are allowed",
    });
  });

  it("returns a standard 400 response when the file exceeds 5 MB", async () => {
    const response = await request(app)
      .post("/upload")
      .attach("file", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "large.png",
        contentType: "image/png",
      })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "File size must not exceed 5 MB",
    });
  });

  it("passes unexpected storage failures to the global 500 handler", async () => {
    uploadBehavior.storageError = new Error("Cloudinary unavailable");

    const response = await request(app)
      .post("/upload")
      .attach("file", Buffer.from("image"), {
        filename: "image.png",
        contentType: "image/png",
      })
      .expect(500);

    expect(response.body).toEqual({
      success: false,
      message: "Internal Server Error",
    });
  });
});
