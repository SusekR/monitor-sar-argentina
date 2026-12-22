// Rain forecast from Open-Meteo (ADR 0007): what three weather models expect to
// fall in the next 24, 48 and 72 hours. They often disagree, so we keep the lowest
// and the highest total instead of picking one.

export const MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'];

export const rainUrl = ({ lat, lon }) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
  `&hourly=precipitation&models=${MODELS.join(',')}&timeformat=unixtime&timezone=UTC&forecast_days=4`;

// { mm24: [low, high], mm48, mm72 }; null where fewer than two models cover it.
// byModel keeps each model's three totals, for the sources section.
export function buildRain({ hourly }, now) {
  const total = (values, hours) => {
    let sum = 0;
    let counted = 0;
    hourly.time.forEach((seconds, i) => {
      // Each figure is the rain of the hour that ends at `seconds`.
      const at = seconds * 1000;
      if (at <= now || at > now + hours * 60 * 60 * 1000 || !Number.isFinite(values?.[i])) return;
      sum += values[i];
      counted++;
    });
    return counted >= hours - 1 ? Math.round(sum) : null;
  };
  const range = (hours) => {
    const totals = MODELS.map((model) => total(hourly[`precipitation_${model}`], hours)).filter((mm) => mm !== null);
    return totals.length < 2 ? null : [Math.min(...totals), Math.max(...totals)];
  };
  const byModel = Object.fromEntries(
    MODELS.map((model) => [model, [24, 48, 72].map((hours) => total(hourly[`precipitation_${model}`], hours))]),
  );
  return { mm24: range(24), mm48: range(48), mm72: range(72), byModel };
}
