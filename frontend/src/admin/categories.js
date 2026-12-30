import { useMemo } from "react";
import { useLoad } from "./api.js";

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Options for an antd Select: main categories with their subcategories.
// withMain also lets the user choose the main category itself.
export const useCategoryOptions = (withMain = false) => {
  const { data } = useLoad("/categories");
  return useMemo(() => {
    const all = data || [];
    return all
      .filter(({ parent }) => parent === null)
      .map((main) => ({
        label: capitalize(main.name),
        options: [
          ...(withMain
            ? [{ value: main.sub_id, label: `All ${main.name}` }]
            : []),
          ...all
            .filter(({ parent }) => parent === main.sub_id)
            .map(({ sub_id, name }) => ({
              value: sub_id,
              label: `${capitalize(name)} (${main.name})`,
            })),
        ],
      }))
      .filter(({ options }) => options.length);
  }, [data, withMain]);
};

export const searchLabel = (text, option) =>
  String(option.label).toLowerCase().includes(text.toLowerCase());
