import { useEffect, useState } from "react";
import { api } from "../services/api";
import NutritionDatePage from "./NutritionDatePage";

function RecommendationDay({ date }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.getRecommendations(date)
      .then(data => { if (active) setResult(data); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [date, attempt]);

  if (error) return (
    <div>
      <p role="alert">{error}</p>
      <button onClick={() => { setError(""); setAttempt(value => value + 1); }}>Retry</button>
    </div>
  );
  if (!result) return <p>Loading recommendations…</p>;

  return (
    <div>
      <section className="card">
        <h2>Remaining Calories</h2>
        <p>Daily target: {result.daily_calorie_target} kcal</p>
        <p>Calories eaten: {result.calories_eaten} kcal</p>
        <p>Remaining calories: <strong data-testid="remaining-calories">{result.remaining_calories}</strong> kcal</p>
      </section>
      <section className="card">
        <h2>Recommended Foods</h2>
        <p>{result.message}</p>
        {result.foods.length > 0 && (
          <ul>{result.foods.map(food => (
            <li key={food.id}><strong>{food.name}</strong> · {food.serving_description} · {food.calories} kcal</li>
          ))}</ul>
        )}
      </section>
    </div>
  );
}

export default function Recommendations() {
  return <NutritionDatePage title="Food Recommendations" dayComponent={RecommendationDay} />;
}
