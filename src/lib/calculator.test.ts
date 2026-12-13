import { describe, it, expect } from 'vitest';
import { evaluateExpression } from './calculator-parser';

describe('calculator parser security and locale', () => {
  it('evaluates locale-aware numbers for pl-PL', () => {
    expect(evaluateExpression('2,5', 'pl-PL')).toBe(2.5);
    expect(evaluateExpression('1 250', 'pl-PL')).toBe(1250);
    expect(evaluateExpression('1,250', 'pl-PL')).toBe(1.25);
    expect(() => evaluateExpression('1.250', 'pl-PL')).toThrow(/valid number/i);
    expect(evaluateExpression('2,5%', 'pl-PL')).toBe(0.025);
  });

  it('evaluates locale-aware thousands separators for en-US', () => {
    expect(evaluateExpression('1,250', 'en-US')).toBe(1250);
    expect(evaluateExpression('1,234,567', 'en-US')).toBe(1234567);
  });

  it('rejects a decimal comma when the locale expects a dot', () => {
    expect(() => evaluateExpression('2,5', 'en-US')).toThrow(/valid number/i);
  });

  it('supports de-DE and fr-FR grouping and decimal separators', () => {
    expect(evaluateExpression('1.250,5', 'de-DE')).toBe(1250.5);
    expect(evaluateExpression('1 250,5', 'fr-FR')).toBe(1250.5);
  });

  it('does not evaluate units or unsupported characters', () => {
    expect(() => evaluateExpression('12ft 6in', 'pl-PL')).toThrow(/Unsupported characters/i);
    expect(() => evaluateExpression('1e3', 'pl-PL')).toThrow(/Unsupported characters/i);
  });
});

describe('Basic Operations', () => {
  it('evaluates addition, subtraction, multiplication, division', () => {
    expect(evaluateExpression('2 + 3 * 4')).toBe(14);
    expect(evaluateExpression('(2 + 3) * 4')).toBe(20);
    expect(evaluateExpression('10 - 4 / 2')).toBe(8);
    expect(evaluateExpression('10 / 4')).toBe(2.5);
  });

  it('handles negative numbers and decimals', () => {
    expect(evaluateExpression('-5 + 3')).toBe(-2);
    expect(evaluateExpression('0.1 + 0.2')).toBeCloseTo(0.3);
  });

  it('handles percentage operator', () => {
    expect(evaluateExpression('50 % 10')).toBe(0);
  });
});

describe('Security & Input Validation', () => {
  it('does not use Function or eval constructor', () => {
    const codeStr = evaluateExpression.toString();
    expect(codeStr).not.toContain('Function');
    expect(codeStr).not.toContain('eval');
  });

  it('rejects malicious JavaScript injection attempts', () => {
    expect(() => evaluateExpression('console.log("XSS")')).toThrow();
    expect(() => evaluateExpression('alert(1)')).toThrow();
    expect(() => evaluateExpression('window.location="http://evil.com"')).toThrow();
    expect(() => evaluateExpression('process.exit()')).toThrow();
  });

  it('throws on invalid syntax or mismatched parentheses', () => {
    expect(() => evaluateExpression('2 + +')).toThrow();
    expect(() => evaluateExpression('(2 + 3')).toThrow();
    expect(() => evaluateExpression('2 + 3)')).toThrow();
  });

  it('handles division by zero gracefully', () => {
    expect(() => evaluateExpression('1 / 0')).toThrow();
  });
});