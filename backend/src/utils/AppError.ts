import type { ValidationErrorItem } from "../types";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errors?: ValidationErrorItem[];

  constructor(
    statusCode: number,
    message: string,
    errors?: ValidationErrorItem[],
  ) {
    super(message);
    this.statusCode = statusCode;
    if (errors) {
      this.errors = errors;
    }
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
