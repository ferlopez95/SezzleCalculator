package calculator

import (
	"errors"
	"math"
	"testing"
)

func assertAlmostEqual(t *testing.T, got, want float64) {
	t.Helper()

	if math.Abs(got-want) > 1e-9 {
		t.Fatalf("got %v, want %v", got, want)
	}
}

func TestBasicOperations(t *testing.T) {
	assertAlmostEqual(t, Add(3, 2), 5)
	assertAlmostEqual(t, Subtract(3, 2), 1)
	assertAlmostEqual(t, Multiply(3, 2), 6)
}

func TestDecimalMath(t *testing.T) {
	assertAlmostEqual(t, Add(0.1, 0.2), 0.3)
	assertAlmostEqual(t, Multiply(2.5, 4), 10)
}

func TestDivide(t *testing.T) {
	result, err := Divide(9, 3)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	assertAlmostEqual(t, result, 3)
}

func TestDivideByZero(t *testing.T) {
	_, err := Divide(9, 0)
	if !errors.Is(err, ErrDivisionByZero) {
		t.Fatalf("got %v, want %v", err, ErrDivisionByZero)
	}
}

func TestExponentiate(t *testing.T) {
	assertAlmostEqual(t, Exponentiate(2, 3), 8)
}

func TestSquareRoot(t *testing.T) {
	result, err := SquareRoot(81)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	assertAlmostEqual(t, result, 9)
}

func TestSquareRootNegativeInput(t *testing.T) {
	_, err := SquareRoot(-4)
	if !errors.Is(err, ErrNegativeSquareRoot) {
		t.Fatalf("got %v, want %v", err, ErrNegativeSquareRoot)
	}
}

func TestPercentage(t *testing.T) {
	assertAlmostEqual(t, Percentage(250, 12), 30)
}
