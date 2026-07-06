export type Operation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'exponentiate'
  | 'sqrt'
  | 'percentage';

export type CalculationInput =
  | { operation: 'add' | 'subtract' | 'multiply' | 'divide'; a: number; b: number }
  | { operation: 'exponentiate'; base: number; exponent: number }
  | { operation: 'sqrt'; value: number }
  | { operation: 'percentage'; value: number; percent: number };

type ApiResult = {
  result: number;
};

type ApiError = {
  error: string;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

export async function calculate(input: CalculationInput): Promise<number> {
  const { operation, ...payload } = input;
  const response = await fetch(`${API_BASE_URL}/api/${operation}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = (await response.json()) as ApiResult | ApiError;

  if (!response.ok) {
    throw new Error('error' in data ? data.error : 'Calculation failed');
  }

  if (!('result' in data) || typeof data.result !== 'number') {
    throw new Error('The calculator API returned an invalid response');
  }

  return data.result;
}
