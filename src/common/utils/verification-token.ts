import { createHash, randomBytes } from "node:crypto";

export const generateVerificationToken = () => randomBytes(32).toString("hex");

export const hashVerificationToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const isValidVerificationTokenFormat = (token: string) =>
  /^[a-f0-9]{64}$/i.test(token);
