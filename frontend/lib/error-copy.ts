import { BackendApiError } from "@/lib/api";

type ErrorCopyInput = {
  title: string;
  fallbackDescription: string;
};

type ErrorCopy = {
  title: string;
  description: string;
};

export function resolvePageErrorCopy(error: unknown, copy: ErrorCopyInput): ErrorCopy {
  if (error instanceof BackendApiError) {
    if (error.status === 401) {
      return {
        title: "Session expired",
        description: "Sign in again to continue."
      };
    }

    if (error.status === 403) {
      return {
        title: "Access denied",
        description: "Your account cannot access this resource."
      };
    }

    if (error.status === 404) {
      return {
        title: "Resource unavailable",
        description: "The requested data was not found."
      };
    }

    if (error.status >= 500) {
      return {
        title: copy.title,
        description: "The service is temporarily unavailable. Try again in a moment."
      };
    }
  }

  return {
    title: copy.title,
    description: copy.fallbackDescription
  };
}
