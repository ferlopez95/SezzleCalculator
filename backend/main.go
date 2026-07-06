package main

import (
	"encoding/json"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"

	"sezzle-calculator/backend/calculator"
)

type binaryRequest struct {
	A *float64 `json:"a"`
	B *float64 `json:"b"`
}

type exponentRequest struct {
	Base     *float64 `json:"base"`
	Exponent *float64 `json:"exponent"`
}

type unaryRequest struct {
	Value *float64 `json:"value"`
}

type percentageRequest struct {
	Value   *float64 `json:"value"`
	Percent *float64 `json:"percent"`
}

type resultResponse struct {
	Result float64 `json:"result"`
}

type errorResponse struct {
	Error string `json:"error"`
}

func main() {
	mux := http.NewServeMux()
	registerRoutes(mux)

	log.Println("calculator app listening on :8080")
	if err := http.ListenAndServe(":8080", withCORS(mux)); err != nil {
		log.Fatal(err)
	}
}

func registerRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/add", binaryHandler(func(a, b float64) (float64, error) {
		return calculator.Add(a, b), nil
	}))
	mux.HandleFunc("POST /api/subtract", binaryHandler(func(a, b float64) (float64, error) {
		return calculator.Subtract(a, b), nil
	}))
	mux.HandleFunc("POST /api/multiply", binaryHandler(func(a, b float64) (float64, error) {
		return calculator.Multiply(a, b), nil
	}))
	mux.HandleFunc("POST /api/divide", binaryHandler(calculator.Divide))
	mux.HandleFunc("POST /api/exponentiate", exponentHandler)
	mux.HandleFunc("POST /api/sqrt", sqrtHandler)
	mux.HandleFunc("POST /api/percentage", percentageHandler)
	mux.HandleFunc("GET /", staticHandler(staticDir()))
}

func staticDir() string {
	if configuredDir := os.Getenv("STATIC_DIR"); configuredDir != "" {
		return configuredDir
	}

	return "../frontend/dist"
}

func staticHandler(root string) http.HandlerFunc {
	fileServer := http.FileServer(http.Dir(root))

	return func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") {
			http.NotFound(w, r)
			return
		}

		cleanURLPath := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		requestedPath := filepath.Join(root, filepath.FromSlash(cleanURLPath))

		if fileInfo, err := os.Stat(requestedPath); err == nil {
			if !fileInfo.IsDir() {
				fileServer.ServeHTTP(w, r)
				return
			}

			if _, err := os.Stat(filepath.Join(requestedPath, "index.html")); err == nil {
				fileServer.ServeHTTP(w, r)
				return
			}
		}

		http.ServeFile(w, r, filepath.Join(root, "index.html"))
	}
}

func binaryHandler(operation func(float64, float64) (float64, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var request binaryRequest
		if !decodeJSON(w, r, &request) {
			return
		}

		if request.A == nil || request.B == nil {
			writeError(w, http.StatusBadRequest, "fields a and b are required numbers")
			return
		}

		if !isFinite(*request.A) || !isFinite(*request.B) {
			writeError(w, http.StatusBadRequest, "inputs must be finite numbers")
			return
		}

		result, err := operation(*request.A, *request.B)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}

		writeResult(w, result)
	}
}

func exponentHandler(w http.ResponseWriter, r *http.Request) {
	var request exponentRequest
	if !decodeJSON(w, r, &request) {
		return
	}

	if request.Base == nil || request.Exponent == nil {
		writeError(w, http.StatusBadRequest, "fields base and exponent are required numbers")
		return
	}

	if !isFinite(*request.Base) || !isFinite(*request.Exponent) {
		writeError(w, http.StatusBadRequest, "inputs must be finite numbers")
		return
	}

	result := calculator.Exponentiate(*request.Base, *request.Exponent)
	if !isFinite(result) {
		writeError(w, http.StatusBadRequest, "operation result is not a finite number")
		return
	}

	writeResult(w, result)
}

func sqrtHandler(w http.ResponseWriter, r *http.Request) {
	var request unaryRequest
	if !decodeJSON(w, r, &request) {
		return
	}

	if request.Value == nil {
		writeError(w, http.StatusBadRequest, "field value is required")
		return
	}

	if !isFinite(*request.Value) {
		writeError(w, http.StatusBadRequest, "input must be a finite number")
		return
	}

	result, err := calculator.SquareRoot(*request.Value)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	writeResult(w, result)
}

func percentageHandler(w http.ResponseWriter, r *http.Request) {
	var request percentageRequest
	if !decodeJSON(w, r, &request) {
		return
	}

	if request.Value == nil || request.Percent == nil {
		writeError(w, http.StatusBadRequest, "fields value and percent are required numbers")
		return
	}

	if !isFinite(*request.Value) || !isFinite(*request.Percent) {
		writeError(w, http.StatusBadRequest, "inputs must be finite numbers")
		return
	}

	writeResult(w, calculator.Percentage(*request.Value, *request.Percent))
}

func decodeJSON(w http.ResponseWriter, r *http.Request, target any) bool {
	defer r.Body.Close()

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(target); err != nil {
		writeError(w, http.StatusBadRequest, "request body must be valid JSON with the expected fields")
		return false
	}

	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		writeError(w, http.StatusBadRequest, "request body must contain a single JSON object")
		return false
	}

	return true
}

func writeResult(w http.ResponseWriter, result float64) {
	if !isFinite(result) {
		writeError(w, http.StatusBadRequest, "operation result is not a finite number")
		return
	}

	writeJSON(w, http.StatusOK, resultResponse{Result: result})
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, errorResponse{Error: message})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)

	if err := json.NewEncoder(w).Encode(payload); err != nil {
		log.Printf("failed to encode response: %v", err)
	}
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173")
		w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}

func isFinite(value float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0)
}
