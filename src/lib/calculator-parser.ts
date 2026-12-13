import { parseLocaleQuantity } from "./number-input";

export interface ParseResult {
  value: number;
  error?: string;
}

const scanLocaleNumber = (
  input: string,
  start: number,
  locale: string,
): { value: number; end: number } | undefined => {
  let end = start;
  let best: { value: number; end: number } | undefined;

  while (end < input.length) {
    const character = input[end];
    if (!/[\d., \u00a0\u202f]/.test(character)) break;
    end += 1;
    const candidate = input.slice(start, end);
    const value = parseLocaleQuantity(candidate, locale);
    if (value !== undefined) {
      best = { value, end };
    }
  }

  return best;
};

export const sanitizeExpression = (input: string): string => {
  const trimmed = input.replace(/[^0-9+\-*/().%\s]/g, "");
  return trimmed.replace(/\s+/g, " ");
};

export const evaluateExpression = (expression: string, locale: string = "en-US"): number => {
  if (typeof expression !== "string") {
    throw new Error("Invalid expression");
  }

  if (/[a-zA-Z_$]/.test(expression)) {
    throw new Error("Unsupported characters or units. Use numbers and + - * / ( ).");
  }

  if (/[a-zA-Z_$][a-zA-Z0-9_$]*\s*\(/.test(expression)) {
    throw new Error("Unsupported characters or units. Use numbers and + - * / ( ).");
  }

  const sanitized = expression.replace(/\s+/g, " ");
  if (!sanitized.trim()) {
    return 0;
  }

  try {
    const tokens = tokenize(sanitized, locale);
    const parser = new SafeParser(tokens);
    const result = parser.parse();
    if (typeof result !== "number" || !Number.isFinite(result)) {
      throw new Error("Invalid result");
    }
    return result;
  } catch (error) {
    if (error instanceof Error && /Bad input|Unexpected token|Missing closing|Invalid number/.test(error.message)) {
      throw new Error("Enter a valid number and operators for the selected locale.");
    }
    throw error;
  }
};

class SafeParser {
  private tokens: string[];
  private pos = 0;

  constructor(tokens: string[]) {
    this.tokens = tokens;
  }

  parse(): number {
    const result = this.parseExpression();
    if (this.pos < this.tokens.length) {
      throw new Error('Unexpected token');
    }
    return result;
  }

  private peek(): string | undefined {
    return this.tokens[this.pos];
  }

  private consume(): string | undefined {
    return this.tokens[this.pos++];
  }

  private parseExpression(): number {
    let left = this.parseTerm();
    while (this.peek() === '+' || this.peek() === '-') {
      const op = this.consume();
      const right = this.parseTerm();
      if (op === '+') left += right;
      else left -= right;
    }
    return left;
  }

  private parseTerm(): number {
    let left = this.parseFactor();
    while (this.peek() === '*' || this.peek() === '/' || this.peek() === '%') {
      const op = this.consume();
      const right = this.parseFactor();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      }
      else if (op === '%') left %= right;
    }
    return left;
  }

  private parseFactor(): number {
    const token = this.consume();
    if (token === undefined) {
      throw new Error('Unexpected end of expression');
    }
    if (token === '+') {
      return this.parseFactor();
    }
    if (token === '-') {
      return -this.parseFactor();
    }
    if (token === '(') {
      const value = this.parseExpression();
      if (this.consume() !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      return value;
    }
    const num = parseFloat(token);
    if (isNaN(num)) {
      throw new Error('Bad input');
    }
    return num;
  }
}

function tokenize(input: string, locale: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    const char = input[i];
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    if ('+-*/()%'.includes(char)) {
      tokens.push(char);
      i++;
      continue;
    }
    if (/[0-9.,]/.test(char)) {
      const scanned = scanLocaleNumber(input, i, locale);
      if (!scanned) {
        throw new Error('Bad input');
      }
      tokens.push(String(scanned.value));
      i = scanned.end;

      // Support percent notation: 5% => 0.05, but keep 50 % 10 as modulo.
      let percentIndex = i;
      while (percentIndex < input.length && /\s/.test(input[percentIndex])) {
        percentIndex += 1;
      }
      if (input[percentIndex] === '%' && !/^\s*\d/.test(input.slice(percentIndex + 1))) {
        tokens[tokens.length - 1] = String(scanned.value / 100);
        i = percentIndex + 1;
      }
      continue;
    }
    throw new Error('Bad input');
  }
  return tokens;
}