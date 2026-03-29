"use node";

import { GoogleGenAI, type Part } from "@google/genai";
import { z } from "zod";
import { sleep } from "../lib/utils";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_FAST_MODEL = process.env.GEMINI_FAST_MODEL || "gemini-2.5-flash-lite";

export class GeminiStructuredOutputError extends Error {
  constructor(
    message: string,
    readonly userMessage: string,
    readonly code:
      | "missing_api_key"
      | "invalid_api_key"
      | "service_unavailable"
      | "invalid_model_response"
      | "schema_validation_failure"
      | "unknown_error",
    readonly retryable = false,
    readonly metadata?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "GeminiStructuredOutputError";
  }
}

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiStructuredOutputError(
      "Missing GEMINI_API_KEY in Convex environment variables.",
      "Gemini is not configured on the Convex deployment. Add GEMINI_API_KEY before running AI analysis.",
      "missing_api_key",
    );
  }
  return new GoogleGenAI({ apiKey });
}

function extractJsonText(responseText: string) {
  const trimmed = responseText.trim();
  if (!trimmed) {
    throw new GeminiStructuredOutputError(
      "The AI response was empty.",
      "The AI service returned an empty result, so no case updates were saved.",
      "invalid_model_response",
      );
  }

  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "");
  }

  return trimmed;
}

function classifyUpstreamFailure(error: unknown, operationName: string, model: string) {
  if (error instanceof GeminiStructuredOutputError) {
    return error;
  }

  const message = error instanceof Error ? error.message : String(error);
  const normalized = message.toLowerCase();
  const sharedMetadata = {
    operationName,
    model,
    cause: message,
  };

  if (
    normalized.includes("api key not valid") ||
    normalized.includes("api_key_invalid") ||
    normalized.includes("invalid api key") ||
    normalized.includes("credential") ||
    normalized.includes("401") ||
    normalized.includes("403")
  ) {
    return new GeminiStructuredOutputError(
      `${operationName} failed because the configured Gemini API key is invalid.`,
      "Gemini is configured with an invalid API key on the Convex deployment. Update GEMINI_API_KEY before retrying. No case updates were saved.",
      "invalid_api_key",
      false,
      sharedMetadata,
    );
  }

  if (
    normalized.includes("429") ||
    normalized.includes("503") ||
    normalized.includes("504") ||
    normalized.includes("deadline") ||
    normalized.includes("timed out") ||
    normalized.includes("timeout") ||
    normalized.includes("temporar") ||
    normalized.includes("unavailable") ||
    normalized.includes("overloaded") ||
    normalized.includes("rate limit") ||
    normalized.includes("network")
  ) {
    return new GeminiStructuredOutputError(
      `${operationName} failed because the Gemini service is temporarily unavailable.`,
      "Gemini is temporarily unavailable right now. Please retry in a moment. No case updates were saved.",
      "service_unavailable",
      true,
      sharedMetadata,
    );
  }

  if (
    normalized.includes("404") ||
    normalized.includes("not found") ||
    normalized.includes("unsupported model") ||
    normalized.includes("unknown model")
  ) {
    return new GeminiStructuredOutputError(
      `${operationName} failed because model ${model} is unavailable.`,
      `The configured Gemini model (${model}) is unavailable. Check GEMINI_MODEL or GEMINI_FAST_MODEL and try again.`,
      "service_unavailable",
      false,
      sharedMetadata,
    );
  }

  return new GeminiStructuredOutputError(
    `${operationName} failed before a valid response was produced.`,
    "Gemini could not complete the request right now. No case updates were saved.",
    "unknown_error",
    true,
    sharedMetadata,
  );
}

export async function runStructuredGemini<T>({
  schema,
  prompt,
  parts = [],
  model = GEMINI_MODEL,
  operationName,
  normalizeParsedJson,
}: {
  schema: z.ZodType<T>;
  prompt: string;
  parts?: Part[];
  model?: string;
  operationName: string;
  normalizeParsedJson?: (parsedJson: unknown) => unknown;
}) {
  const ai = getClient();
  let lastError: unknown;
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ text: prompt }, ...parts],
        config: {
          candidateCount: 1,
          temperature: 0.2,
          topP: 0.8,
          responseMimeType: "application/json",
        },
      });

      const raw = extractJsonText(response.text ?? "");
      let parsedJson: unknown;

      try {
        parsedJson = JSON.parse(raw);
      } catch (error) {
        throw new GeminiStructuredOutputError(
          `${operationName} returned invalid JSON.`,
          "The AI service returned malformed JSON, so no case updates were saved.",
          "invalid_model_response",
          false,
          {
            operationName,
            model,
            raw,
            cause: error instanceof Error ? error.message : String(error),
          },
        );
      }

      const normalizedJson = normalizeParsedJson ? normalizeParsedJson(parsedJson) : parsedJson;
      const parsedResult = schema.safeParse(normalizedJson);
      if (!parsedResult.success) {
        throw new GeminiStructuredOutputError(
          `${operationName} returned data that failed schema validation.`,
          "The AI response did not match the expected format, so no case updates were saved.",
          "schema_validation_failure",
          false,
          {
            operationName,
            model,
            raw,
            normalized: normalizedJson,
            issues: parsedResult.error.flatten(),
          },
        );
      }

      return parsedResult.data;
    } catch (error) {
      const classifiedError = classifyUpstreamFailure(error, operationName, model);
      lastError = classifiedError;
      if (classifiedError.retryable && attempt < maxAttempts - 1) {
        await sleep(300 * 2 ** attempt);
        continue;
      }
      break;
    }
  }

  console.error("Gemini structured response failure", {
    operationName,
    error:
      lastError instanceof GeminiStructuredOutputError
        ? {
            message: lastError.message,
            metadata: lastError.metadata,
          }
        : lastError,
  });

  if (lastError instanceof GeminiStructuredOutputError) {
    throw lastError;
  }

  throw new GeminiStructuredOutputError(
    `${operationName} failed before a valid response was produced.`,
    "Gemini could not complete the request right now. No case updates were saved.",
    "unknown_error",
    true,
    {
      operationName,
      model,
      cause: lastError instanceof Error ? lastError.message : String(lastError),
    },
  );
}

export function getDefaultModel() {
  return GEMINI_MODEL;
}

export function getFastModel() {
  return GEMINI_FAST_MODEL;
}

export function getSafeGeminiErrorMessage(
  error: unknown,
  fallback = "The AI service could not complete the request. No case updates were saved.",
) {
  if (error instanceof GeminiStructuredOutputError) {
    return error.userMessage;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}

export async function storageBlobToPart(blob: Blob, mimeType: string): Promise<Part> {
  const bytes = Buffer.from(await blob.arrayBuffer()).toString("base64");
  return {
    inlineData: {
      data: bytes,
      mimeType,
    },
  };
}
