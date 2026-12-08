"""
Offline ML Anomaly Model Trainer for SentinelAI.
Reads `data/training_traces.csv` (or generates realistic baseline multi-domain traces if missing),
fits IsolationForest on [amount, hour, velocity, limit_ratio], and saves `app/models/isolation_forest.pkl`.
"""
import csv
import os
import joblib
import numpy as np
from sklearn.ensemble import IsolationForest

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
CSV_PATH = os.path.join(DATA_DIR, "training_traces.csv")
MODEL_PATH = os.path.join(os.path.dirname(__file__), "app", "models", "isolation_forest.pkl")


def ensure_training_csv(n_rows: int = 2500) -> None:
    if os.path.exists(CSV_PATH):
        return
    os.makedirs(DATA_DIR, exist_ok=True)
    rng = np.random.default_rng(42)

    with open(CSV_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["amount", "hour", "velocity", "limit_ratio"])
        for _ in range(n_rows):
            amount = round(float(rng.uniform(100.0, 5000.0)), 2)
            hour = int(rng.integers(9, 19))
            velocity = int(rng.poisson(2))
            limit_ratio = round(amount / 15000.0, 6)
            writer.writerow([amount, hour, velocity, limit_ratio])


def load_training_matrix() -> np.ndarray:
    rows = []
    with open(CSV_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append([
                float(row["amount"]),
                float(row["hour"]),
                float(row["velocity"]),
                float(row["limit_ratio"]),
            ])
    return np.array(rows, dtype=float)


def main() -> None:
    ensure_training_csv()
    X_train = load_training_matrix()
    model = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
    model.fit(X_train)
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    print(f"Trained IsolationForest on {len(X_train)} rows from {CSV_PATH}")
    print(f"Saved model artifact to {MODEL_PATH}")


if __name__ == "__main__":
    main()
