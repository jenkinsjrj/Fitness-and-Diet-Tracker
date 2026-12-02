import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";
import NutritionDatePage from "./NutritionDatePage";

function newItem(key) {
  return { key, food_id: "", servings: "1" };
}

function NutritionDay({ date, busy, setBusy }) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [mealType, setMealType] = useState("Breakfast");
  const [items, setItems] = useState(() => [newItem(0)]);
  const nextKey = useRef(1);

  useEffect(() => {
    let active = true;
    Promise.all([api.getFoods(), api.getMeals(date), api.getNutrition(date)])
      .then(([foods, meals, summary]) => {
        if (active) setData({ foods, meals, summary });
      })
      .catch(error => { if (active) setLoadError(error.message); });
    return () => { active = false; };
  }, [date, revision]);

  function reload() {
    setData(null);
    setLoadError("");
    setRevision(value => value + 1);
  }

  function updateItem(key, field, value) {
    setItems(rows => rows.map(row =>
      row.key === key ? { ...row, [field]: value } : row
    ));
  }

  async function changeMeal(operation, successMessage) {
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      await operation();
      setNotice(successMessage);
      reload();
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function saveMeal(event) {
    event.preventDefault();
    const meal = {
      meal_date: date,
      meal_type: mealType,
      items: items.map(item => ({
        food_id: Number(item.food_id),
        servings: Number(item.servings),
      })),
    };
    changeMeal(async () => {
      await api.addMeal(meal);
      setItems([newItem(0)]);
    }, "Meal saved.");
  }

  const status = notice && <p role="status">{notice}</p>;
  if (loadError) return (
    <div>{status}<p role="alert">{loadError}</p><button onClick={reload}>Retry</button></div>
  );
  if (!data) return <div>{status}<p>Loading nutrition…</p></div>;

  const { foods, meals, summary } = data;
  return (
    <div>
      {status}
      {actionError && <p role="alert">{actionError}</p>}
      <section className="card">
        <h2>Daily Nutrition</h2>
        <p>Calories eaten: <strong data-testid="calories-eaten">{summary.calories}</strong> / {summary.daily_calorie_target} kcal</p>
        <p>Remaining calories: <strong data-testid="remaining-calories">{summary.remaining_calories}</strong> kcal</p>
        <p>Protein: {summary.protein_g} g · Carbohydrates: {summary.carbs_g} g · Fat: {summary.fat_g} g</p>
      </section>
      <section className="card">
        <h2>Log a Meal</h2>
        {foods.length === 0 ? <p>No foods are available to log.</p> : (
          <form onSubmit={saveMeal}>
            <fieldset disabled={busy}>
              <legend>Meal details</legend>
              <p><label>Meal type{" "}
                <select value={mealType} onChange={event => setMealType(event.target.value)}>
                  {["Breakfast", "Lunch", "Dinner", "Snack"].map(type =>
                    <option key={type}>{type}</option>)}
                </select>
              </label></p>
              {items.map((row, index) => (
                <fieldset key={row.key}>
                  <legend>Item {index + 1}</legend>
                  <label>Food{" "}
                    <select required value={row.food_id}
                      onChange={event => updateItem(row.key, "food_id", event.target.value)}>
                      <option value="">Choose a food</option>
                      {foods.map(food => <option key={food.id} value={food.id}>
                        {food.name} ({food.serving_description})
                      </option>)}
                    </select>
                  </label>{" "}
                  <label>Servings{" "}
                    <input required type="number" min="0.01" max="9999.99" step="0.01"
                      value={row.servings}
                      onChange={event => updateItem(row.key, "servings", event.target.value)} />
                  </label>{" "}
                  {items.length > 1 && <button type="button"
                    onClick={() => setItems(rows => rows.filter(item => item.key !== row.key))}>
                    Remove item
                  </button>}
                </fieldset>
              ))}
              <p>
                <button type="button" onClick={() => {
                  const item = newItem(nextKey.current++);
                  setItems(rows => [...rows, item]);
                }}>Add another food</button>{" "}
                <button type="submit">Save meal</button>
              </p>
            </fieldset>
          </form>
        )}
      </section>
      <section className="card">
        <h2>Meal History</h2>
        {meals.length === 0 && <p>No meals logged for this date.</p>}
        {meals.map(meal => (
          <article key={meal.id} data-meal-id={meal.id}>
            <h3>{meal.meal_type}</h3>
            <ul>{meal.items.map((item, index) => (
              <li key={index}>{item.name} · {item.servings} × {item.serving_description}</li>
            ))}</ul>
            <button disabled={busy}
              onClick={() => changeMeal(() => api.deleteMeal(meal.id), "Meal deleted.")}>
              Delete meal
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}

export default function Nutrition() {
  return <NutritionDatePage title="Nutrition Tracker" dayComponent={NutritionDay} />;
}
