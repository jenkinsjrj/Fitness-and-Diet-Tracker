import { useState } from "react";

function today() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function NutritionDatePage({ title, dayComponent: Day }) {
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const valid = /^[1-9]\d{3}-\d{2}-\d{2}$/.test(date);

  return (
    <div>
      <h1>{title}</h1>
      <p>
        <label>
          Date{" "}
          <input type="date" value={date} min="1000-01-01" max="9999-12-31"
            disabled={busy} onChange={event => setDate(event.target.value)} />
        </label>
      </p>
      {valid ? <Day key={date} date={date} busy={busy} setBusy={setBusy} />
             : <p>Select a valid date.</p>}
    </div>
  );
}
