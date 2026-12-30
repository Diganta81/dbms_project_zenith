import { Tooltip } from "antd";

// A round number at or above the highest value, for the top of the scale.
const niceMax = (value) => {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 3, 4, 5, 6, 8, 10]
    .map((step) => step * power)
    .find((top) => top >= value);
};

const short = (value) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);

// points: [{ label, value }], format: how to write a value in the tooltip.
const BarChart = ({ points, format }) => {
  const max = niceMax(Math.max(...points.map(({ value }) => value), 0));
  const labels = [
    ...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1]),
  ].map((index) => points[index].label);
  return (
    <div className="chart">
      <div className="chart-scale" aria-hidden="true">
        <span>{short(max)}</span>
        <span>{short(max / 2)}</span>
        <span>0</span>
      </div>
      <div className="chart-bars">
        {points.map(({ label, value }) => (
          <Tooltip key={label} title={`${label}: ${format(value)}`}>
            <div className="chart-bar">
              <div style={{ height: `${(Math.max(value, 0) / max) * 100}%` }} />
            </div>
          </Tooltip>
        ))}
      </div>
      <div className="chart-labels" aria-hidden="true">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
};

export default BarChart;
