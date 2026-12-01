export function toKobo(amount) {
  if (
    typeof amount !== "number" &&
    typeof amount !== "string"
  ) {
    throw new Error("Invalid amount");
  }

  const value = String(amount).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    throw new Error("Invalid monetary amount");
  }

  const [whole, decimal = ""] = value.split(".");

  const kobo =
    Number(whole) * 100 +
    Number(decimal.padEnd(2, "0"));

  if (!Number.isSafeInteger(kobo) || kobo <= 0) {
    throw new Error("Invalid monetary amount");
  }

  return kobo;
}

export function toNaira(amount) {
  if (!Number.isSafeInteger(amount)) {
    throw new Error("Invalid kobo amount");
  }

  return amount / 100;
}