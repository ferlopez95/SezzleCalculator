import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { calculate, CalculationInput } from './api/calculatorApi';

vi.mock('./api/calculatorApi', () => ({
  calculate: vi.fn()
}));

const mockedCalculate = vi.mocked(calculate);

describe('App', () => {
  beforeEach(() => {
    mockedCalculate.mockReset();
  });

  it('updates the display as keypad values are clicked', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: '2' }));

    expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('1 + 2');
    expect(mockedCalculate).not.toHaveBeenCalled();
  });

  it('calls the API to calculate expressions with operator precedence', async () => {
    mockedCalculate.mockImplementation(resolveApiCalculation);
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: 'Multiply' }));
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));

    await waitFor(() => expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('14'));
    expect(mockedCalculate).toHaveBeenNthCalledWith(1, { operation: 'multiply', a: 3, b: 4 });
    expect(mockedCalculate).toHaveBeenNthCalledWith(2, { operation: 'add', a: 2, b: 12 });
  });

  it('clears the screen and deletes the last entered digit', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: 'Delete last digit' }));

    expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('12');

    await user.click(screen.getByRole('button', { name: 'C' }));

    expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('0');
  });

  it('calls the API for exponentiation, square root, subtraction, and division', async () => {
    mockedCalculate.mockImplementation(resolveApiCalculation);
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: 'Exponentiation' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));

    await waitFor(() => expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('8'));
    expect(mockedCalculate).toHaveBeenLastCalledWith({ operation: 'exponentiate', base: 2, exponent: 3 });

    await user.click(screen.getByRole('button', { name: 'C' }));
    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Square root' }));

    await waitFor(() => expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('3'));
    expect(mockedCalculate).toHaveBeenLastCalledWith({ operation: 'sqrt', value: 9 });

    await user.click(screen.getByRole('button', { name: 'C' }));
    await user.click(screen.getByRole('button', { name: '8' }));
    await user.click(screen.getByRole('button', { name: 'Subtract' }));
    await user.click(screen.getByRole('button', { name: '6' }));
    await user.click(screen.getByRole('button', { name: 'Divide' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));

    await waitFor(() => expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('6'));
    expect(mockedCalculate).toHaveBeenNthCalledWith(3, { operation: 'divide', a: 6, b: 3 });
    expect(mockedCalculate).toHaveBeenNthCalledWith(4, { operation: 'subtract', a: 8, b: 2 });
  });

  it('uses the API to calculate percentage from the first number in the active operation', async () => {
    mockedCalculate.mockImplementation(resolveApiCalculation);
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Percentage' }));

    await waitFor(() => expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('50 + 4.5'));
    expect(mockedCalculate).toHaveBeenLastCalledWith({ operation: 'percentage', value: 50, percent: 9 });

    await user.click(screen.getByRole('button', { name: 'Equals' }));

    await waitFor(() => expect(screen.getByLabelText(/calculator display/i)).toHaveTextContent('54.5'));
    expect(mockedCalculate).toHaveBeenLastCalledWith({ operation: 'add', a: 50, b: 4.5 });
  });
});

function resolveApiCalculation(input: CalculationInput) {
  switch (input.operation) {
    case 'add':
      return Promise.resolve(input.a + input.b);
    case 'subtract':
      return Promise.resolve(input.a - input.b);
    case 'multiply':
      return Promise.resolve(input.a * input.b);
    case 'divide':
      return Promise.resolve(input.a / input.b);
    case 'exponentiate':
      return Promise.resolve(input.base ** input.exponent);
    case 'sqrt':
      return Promise.resolve(Math.sqrt(input.value));
    case 'percentage':
      return Promise.resolve((input.value * input.percent) / 100);
  }
}
