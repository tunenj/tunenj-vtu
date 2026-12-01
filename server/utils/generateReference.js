import crypto from "node:crypto";

export default function generateReference(prefix = "TNJ") {
  const timestamp = Date.now();

  const random = crypto
    .randomBytes(12)
    .toString("hex")
    .toUpperCase();

  return `${prefix}-${timestamp}-${random}`;
}