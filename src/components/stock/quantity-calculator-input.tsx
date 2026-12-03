"use client";

import * as React from "react";
import { Input, Text } from "@/pixel";
import { formatThousands } from "@/pixel/Input";
import { cleanDecimal } from "@/components/shared/decimal";

type QuantityCalculatorInputProps = {
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  /** Accessible name of the field (it sits in a table cell with no visible label). */
  "aria-label"?: string;
  isInvalid?: boolean;
};

type Token =
  | { type: "number"; value: number }
  | { type: "operator"; value: Operator }
  | { type: "paren"; value: "(" | ")" };

type Operator = "+" | "-" | "*" | "/";

function isOperator(value: string): value is Operator {
  return value === "+" || value === "-" || value === "*" || value === "/";
}

function tokenize(expression: string) {
  const tokens: Token[] = [];
  const source = expression.replace(/,/g, ".");
  let index = 0;

  while (index < source.length) {
    const char = source[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (isOperator(char)) {
      tokens.push({ type: "operator", value: char });
      index += 1;
      continue;
    }
    if (char === "(" || char === ")") {
      tokens.push({ type: "paren", value: char });
      index += 1;
      continue;
    }
    if (/\d|\./.test(char)) {
      const start = index;
      while (index < source.length && /[\d.]/.test(source[index])) index += 1;
      const raw = source.slice(start, index);
      if ((raw.match(/\./g) ?? []).length > 1) throw new Error("Invalid number");
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error("Invalid number");
      tokens.push({ type: "number", value });
      continue;
    }
    throw new Error("Unsupported character");
  }

  return tokens;
}

function evaluateExpression(expression: string) {
  const tokens = tokenize(expression);
  let index = 0;

  function peek() {
    return tokens[index];
  }

  function consume() {
    const token = tokens[index];
    index += 1;
    return token;
  }

  function parseFactor(): number {
    const token = peek();
    if (!token) throw new Error("Incomplete expression");

    if (token.type === "operator" && (token.value === "+" || token.value === "-")) {
      consume();
      const value = parseFactor();
      return token.value === "-" ? -value : value;
    }

    if (token.type === "number") {
      consume();
      return token.value;
    }

    if (token.type === "paren" && token.value === "(") {
      consume();
      const value = parseExpression();
      const close = consume();
      if (!close || close.type !== "paren" || close.value !== ")") {
        throw new Error("Missing closing parenthesis");
      }
      return value;
    }

    throw new Error("Expected a number");
  }

  function parseTerm(): number {
    let value = parseFactor();
    while (peek()?.type === "operator" && (peek().value === "*" || peek().value === "/")) {
      const operator = consume();
      const right = parseFactor();
      if (operator.value === "*") value *= right;
      if (operator.value === "/") {
        if (right === 0) throw new Error("Cannot divide by zero");
        value /= right;
      }
    }
    return value;
  }

  function parseExpression(): number {
    let value = parseTerm();
    while (peek()?.type === "operator" && (peek().value === "+" || peek().value === "-")) {
      const operator = consume();
      const right = parseTerm();
      value = operator.value === "+" ? value + right : value - right;
    }
    return value;
  }

  if (!expression.trim()) throw new Error("Enter a calculation");
  const result = parseExpression();
  if (index !== tokens.length) throw new Error("Invalid expression");
  if (!Number.isFinite(result)) throw new Error("Invalid result");
  return result;
}

function formatResult(value: number) {
  return String(Number(value.toFixed(4)));
}

/** Something to calculate: an operator or a parenthesis after the first character. */
function isExpression(text: string) {
  return /[+*/()x×]|.-/i.test(text.trim());
}

/**
 * A decimal quantity field that calculates in place (no separate calculator):
 * type a sum like "250+250+120" or "2x12", and on Enter or leaving the field
 * it becomes its result. A plain number is kept as typed. An invalid sum stays
 * in the field, marked invalid, with the reason under it. Not editing, the
 * value shows with thousands dots.
 */
export function QuantityCalculatorInput({
  value,
  onValueChange,
  disabled,
  "aria-label": ariaLabel,
  isInvalid = false,
}: QuantityCalculatorInputProps) {
  // While editing, the raw text (a sum may be in progress); otherwise null.
  const [draft, setDraft] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");

  function commit() {
    if (draft === null) return;
    const text = draft.trim();
    if (!text) {
      onValueChange("");
      setDraft(null);
      setError("");
      return;
    }
    if (!isExpression(text)) {
      onValueChange(cleanDecimal(text));
      setDraft(null);
      setError("");
      return;
    }
    try {
      const result = evaluateExpression(text.replace(/[x×]/gi, "*"));
      if (result < 0) {
        setError("Quantity cannot be negative");
        return;
      }
      onValueChange(formatResult(result));
      setDraft(null);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid calculation");
    }
  }

  const shown = draft ?? (value ? formatThousands(value) : "");

  // Not editable (viewing): the number itself, never a disabled field.
  if (disabled) {
    return (
      <span style={{ display: "block", textAlign: "right", whiteSpace: "nowrap" }}>
        {value ? formatThousands(value) : "—"}
      </span>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
      <Input
        aria-label={ariaLabel}
        // Text, not a number keypad: a sum needs + - x / too.
        autoComplete="off"
        thousands={false}
        value={shown}
        onFocus={() => {
          // Edit the plain number (decimal comma, no thousands dots).
          if (draft === null) setDraft(value ? value.replace(".", ",") : "");
        }}
        onChange={(e) => {
          setDraft(e.target.value.replace(/[^\d.,+\-*/()xX× ]/g, ""));
          setError("");
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
          if (e.key === "Escape") {
            setDraft(null);
            setError("");
          }
        }}
        disabled={disabled}
        isInvalid={isInvalid || Boolean(error)}
        isFullWidth
        style={{ textAlign: "right" }}
      />
      {error && (
        <Text as="span" size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
          {error}
        </Text>
      )}
    </div>
  );
}
