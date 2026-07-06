import { useMemo, useState } from 'react';
import { calculate, Operation } from '../api/calculatorApi';

type BinaryOperator = '+' | '-' | 'x' | '/' | '^';

type CalculatorState = {
  currentValue: string;
  error: string | null;
  justEvaluated: boolean;
  tokens: string[];
};

type CalculatorButton = {
  ariaLabel?: string;
  className?: string;
  label: string;
  onClick: () => void;
};

const initialState: CalculatorState = {
  currentValue: '0',
  error: null,
  justEvaluated: false,
  tokens: []
};

const binaryOperators: BinaryOperator[] = ['+', '-', 'x', '/', '^'];

export default function Calculator() {
  const [calculatorState, setCalculatorState] = useState<CalculatorState>(initialState);
  const [isCalculating, setIsCalculating] = useState(false);

  const displayValue = useMemo(() => getDisplayValue(calculatorState), [calculatorState]);

  function clearCalculator() {
    setCalculatorState(initialState);
  }

  function deleteLastEntry() {
    setCalculatorState((currentState) => {
      if (currentState.error || currentState.justEvaluated) {
        return initialState;
      }

      if (currentState.currentValue.length > 1) {
        return {
          ...currentState,
          currentValue: currentState.currentValue.slice(0, -1)
        };
      }

      if (currentState.currentValue !== '') {
        return {
          ...currentState,
          currentValue: currentState.tokens.length > 0 ? '' : '0'
        };
      }

      if (currentState.tokens.length > 0) {
        return {
          ...currentState,
          tokens: currentState.tokens.slice(0, -1)
        };
      }

      return initialState;
    });
  }

  function enterDigit(digit: string) {
    setCalculatorState((currentState) => {
      const nextState = resetIfNeeded(currentState);

      if (nextState.currentValue === '0') {
        return {
          ...nextState,
          currentValue: digit
        };
      }

      if (nextState.currentValue.length >= 16) {
        return nextState;
      }

      return {
        ...nextState,
        currentValue: `${nextState.currentValue}${digit}`
      };
    });
  }

  function enterDecimal() {
    setCalculatorState((currentState) => {
      const nextState = resetIfNeeded(currentState);

      if (nextState.currentValue.includes('.')) {
        return nextState;
      }

      return {
        ...nextState,
        currentValue: nextState.currentValue === '' ? '0.' : `${nextState.currentValue}.`
      };
    });
  }

  function enterBinaryOperator(operator: BinaryOperator) {
    setCalculatorState((currentState) => {
      if (currentState.error) {
        return {
          ...initialState,
          tokens: ['0', operator],
          currentValue: ''
        };
      }

      if (currentState.currentValue === '') {
        const lastToken = currentState.tokens.at(-1);

        if (isBinaryOperator(lastToken)) {
          return {
            ...currentState,
            tokens: [...currentState.tokens.slice(0, -1), operator]
          };
        }

        return currentState;
      }

      return {
        currentValue: '',
        error: null,
        justEvaluated: false,
        tokens: [...currentState.tokens, currentState.currentValue, operator]
      };
    });
  }

  async function applySquareRoot() {
    const currentState = calculatorState;

    if (currentState.error || currentState.currentValue === '') {
      return;
    }

    await updateCurrentValueFromApi(() =>
      calculate({
        operation: 'sqrt',
        value: parseDisplayNumber(currentState.currentValue)
      })
    );
  }

  async function applyPercentage() {
    const currentState = calculatorState;

    if (currentState.error || currentState.currentValue === '') {
      return;
    }

    const percent = parseDisplayNumber(currentState.currentValue);
    const value = getPercentageBase(currentState.tokens);

    await updateCurrentValueFromApi(() =>
      calculate({
        operation: 'percentage',
        percent,
        value
      })
    );
  }

  async function updateCurrentValueFromApi(operation: () => Promise<number>) {
    setIsCalculating(true);

    try {
      const nextNumber = await operation();

      setCalculatorState((currentState) => ({
        ...currentState,
        currentValue: formatResult(nextNumber),
        error: null,
        justEvaluated: false
      }));
    } catch (caughtError) {
      setCalculatorState({
        currentValue: '0',
        error: caughtError instanceof Error ? caughtError.message : 'Invalid calculation',
        justEvaluated: true,
        tokens: []
      });
    } finally {
      setIsCalculating(false);
    }
  }

  async function evaluateExpression() {
    const currentState = calculatorState;

    if (currentState.error) {
      setCalculatorState(initialState);
      return;
    }

    const expressionTokens =
      currentState.currentValue === ''
        ? trimTrailingOperator(currentState.tokens)
        : [...currentState.tokens, currentState.currentValue];

    if (expressionTokens.length === 0) {
      return;
    }

    setIsCalculating(true);

    try {
      const result = await evaluateTokens(expressionTokens);

      setCalculatorState({
        currentValue: formatResult(result),
        error: null,
        justEvaluated: true,
        tokens: []
      });
    } catch (caughtError) {
      setCalculatorState({
        currentValue: '0',
        error: caughtError instanceof Error ? caughtError.message : 'Invalid calculation',
        justEvaluated: true,
        tokens: []
      });
    } finally {
      setIsCalculating(false);
    }
  }

  const buttons: CalculatorButton[] = [
    { className: 'utility-button', label: 'C', onClick: clearCalculator },
    { ariaLabel: 'Delete last digit', className: 'utility-button', label: 'DEL', onClick: deleteLastEntry },
    { ariaLabel: 'Square root', className: 'operator-button', label: '√', onClick: applySquareRoot },
    { ariaLabel: 'Divide', className: 'operator-button', label: '/', onClick: () => enterBinaryOperator('/') },
    { ariaLabel: 'Percentage', className: 'operator-button', label: '%', onClick: applyPercentage },
    { ariaLabel: 'Exponentiation', className: 'operator-button', label: '^', onClick: () => enterBinaryOperator('^') },
    { ariaLabel: 'Multiply', className: 'operator-button', label: 'x', onClick: () => enterBinaryOperator('x') },
    { ariaLabel: 'Subtract', className: 'operator-button', label: '-', onClick: () => enterBinaryOperator('-') },
    { label: '7', onClick: () => enterDigit('7') },
    { label: '8', onClick: () => enterDigit('8') },
    { label: '9', onClick: () => enterDigit('9') },
    { ariaLabel: 'Add', className: 'operator-button', label: '+', onClick: () => enterBinaryOperator('+') },
    { label: '4', onClick: () => enterDigit('4') },
    { label: '5', onClick: () => enterDigit('5') },
    { label: '6', onClick: () => enterDigit('6') },
    { ariaLabel: 'Equals', className: 'equals-button', label: '=', onClick: evaluateExpression },
    { label: '1', onClick: () => enterDigit('1') },
    { label: '2', onClick: () => enterDigit('2') },
    { label: '3', onClick: () => enterDigit('3') },
    { className: 'zero-button', label: '0', onClick: () => enterDigit('0') },
    { ariaLabel: 'Decimal point', label: '.', onClick: enterDecimal }
  ];

  return (
    <main className="calculator-page">
      <section className="calculator-shell" aria-label="Windows style calculator">
        <output
          className={['calculator-display', calculatorState.error ? 'has-error' : ''].filter(Boolean).join(' ')}
          aria-label="Calculator display"
          aria-live="polite"
          title={displayValue}
        >
          {displayValue}
        </output>

        <div className="calculator-keypad">
          {buttons.map((button) => (
            <button
              aria-label={button.ariaLabel}
              className={['calculator-key', button.className].filter(Boolean).join(' ')}
              disabled={isCalculating}
              key={`${button.label}-${button.ariaLabel ?? button.label}`}
              onClick={button.onClick}
              type="button"
            >
              {button.label}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}

function resetIfNeeded(currentState: CalculatorState): CalculatorState {
  if (!currentState.error && !currentState.justEvaluated) {
    return currentState;
  }

  return {
    ...initialState,
    currentValue: ''
  };
}

function getDisplayValue(state: CalculatorState) {
  if (state.error) {
    return state.error;
  }

  const visibleTokens = state.currentValue === '' ? state.tokens : [...state.tokens, state.currentValue];
  const displayValue = visibleTokens.join(' ').trim();

  return displayValue === '' ? '0' : displayValue;
}

function trimTrailingOperator(tokens: string[]) {
  if (isBinaryOperator(tokens.at(-1))) {
    return tokens.slice(0, -1);
  }

  return tokens;
}

async function evaluateTokens(tokens: string[]) {
  const numbers: number[] = [];
  const operators: BinaryOperator[] = [];

  for (const token of tokens) {
    if (isBinaryOperator(token)) {
      while (shouldApplyOperator(operators.at(-1), token)) {
        await applyOperator(numbers, operators);
      }

      operators.push(token);
      continue;
    }

    const value = Number(token);

    if (!Number.isFinite(value)) {
      throw new Error('Invalid calculation');
    }

    numbers.push(value);
  }

  while (operators.length > 0) {
    await applyOperator(numbers, operators);
  }

  if (numbers.length !== 1 || !Number.isFinite(numbers[0])) {
    throw new Error('Invalid calculation');
  }

  return numbers[0];
}

function shouldApplyOperator(previousOperator: BinaryOperator | undefined, nextOperator: BinaryOperator) {
  if (!previousOperator) {
    return false;
  }

  if (nextOperator === '^') {
    return precedence(previousOperator) > precedence(nextOperator);
  }

  return precedence(previousOperator) >= precedence(nextOperator);
}

async function applyOperator(numbers: number[], operators: BinaryOperator[]) {
  const operator = operators.pop();
  const right = numbers.pop();
  const left = numbers.pop();

  if (!operator || left === undefined || right === undefined) {
    throw new Error('Invalid calculation');
  }

  numbers.push(await calculate(buildBinaryCalculationInput(operator, left, right)));
}

function precedence(operator: BinaryOperator) {
  if (operator === '+' || operator === '-') {
    return 1;
  }

  if (operator === 'x' || operator === '/') {
    return 2;
  }

  return 3;
}

function isBinaryOperator(value: string | undefined): value is BinaryOperator {
  return binaryOperators.includes(value as BinaryOperator);
}

function buildBinaryCalculationInput(operator: BinaryOperator, left: number, right: number) {
  const operation = binaryOperatorOperations[operator];

  if (operation === 'exponentiate') {
    return {
      operation,
      base: left,
      exponent: right
    } as const;
  }

  return {
    operation,
    a: left,
    b: right
  } as const;
}

const binaryOperatorOperations: Record<BinaryOperator, Extract<Operation, 'add' | 'subtract' | 'multiply' | 'divide' | 'exponentiate'>> = {
  '+': 'add',
  '-': 'subtract',
  x: 'multiply',
  '/': 'divide',
  '^': 'exponentiate'
};

function getPercentageBase(tokens: string[]) {
  const previousOperator = tokens.at(-1);
  const previousValue = tokens.at(-2);

  if (isBinaryOperator(previousOperator) && previousValue !== undefined) {
    return parseDisplayNumber(previousValue);
  }

  return 1;
}

function parseDisplayNumber(value: string) {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue)) {
    throw new Error('Invalid calculation');
  }

  return parsedValue;
}

function formatResult(value: number) {
  if (!Number.isFinite(value)) {
    throw new Error('Invalid calculation');
  }

  const roundedValue = Number.parseFloat(value.toPrecision(12));

  return Object.is(roundedValue, -0) ? '0' : String(roundedValue);
}
