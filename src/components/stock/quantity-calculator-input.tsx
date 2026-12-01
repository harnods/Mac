"use client";

import * as React from "react";
import {
  Button,
  ButtonGroup,
  FormControl,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Text,
  Tooltip,
} from "@/pixel";
import { PencilRuler } from "@/pixel/icons";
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

/**
 * A decimal quantity field with a calculator beside it: the icon button opens a
 * Pixel Modal where a simple expression ("2*12+3") is evaluated into the field.
 */
export function QuantityCalculatorInput({
  value,
  onValueChange,
  disabled,
  "aria-label": ariaLabel,
  isInvalid = false,
}: QuantityCalculatorInputProps) {
  const [open, setOpen] = React.useState(false);
  const [expression, setExpression] = React.useState("");
  const [error, setError] = React.useState("");
  const fieldId = React.useId();

  function openCalculator() {
    setExpression(value);
    setError("");
    setOpen(true);
  }

  function applyCalculation() {
    try {
      const result = evaluateExpression(expression);
      if (result < 0) {
        setError("Quantity cannot be negative");
        return;
      }
      onValueChange(formatResult(result));
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid calculation");
    }
  }

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Input
            aria-label={ariaLabel}
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(e) => onValueChange(cleanDecimal(e.target.value))}
            disabled={disabled}
            isInvalid={isInvalid}
            isFullWidth
            style={{ textAlign: "right" }}
          />
        </div>
        {!disabled && (
          <Tooltip content="Calculate quantity">
            <Button type="button" variant="ghost" iconOnly aria-label="Open quantity calculator" onClick={openCalculator}>
              <Icon size="sm">
                <PencilRuler />
              </Icon>
            </Button>
          </Tooltip>
        )}
      </div>
      <Modal isOpen={open} onClose={() => setOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Calculate quantity
            <ModalCloseButton />
          </ModalHeader>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              applyCalculation();
            }}
          >
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                <Text as="p" size="body">
                  Enter a simple calculation, then press Enter to use the result.
                </Text>
                <FormControl label="Calculation" htmlFor={fieldId} isInvalid={Boolean(error)} errorMessage={error}>
                  <Input
                    id={fieldId}
                    autoFocus
                    autoComplete="off"
                    value={expression}
                    onChange={(event) => {
                      setExpression(event.target.value);
                      setError("");
                    }}
                    isInvalid={Boolean(error)}
                    isFullWidth
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Apply</Button>
              </ButtonGroup>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </>
  );
}
