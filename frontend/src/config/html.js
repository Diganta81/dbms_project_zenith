const parseHtml = (html) =>
  new DOMParser().parseFromString(html || "", "text/html");

const textOf = (element) => element?.textContent.trim() || "";

// Many descriptions in the database are HTML from another site, the ones typed
// in the dashboard are plain text. Only the text is used, so nothing in it can
// run on our page.
export const readDescription = (html) => {
  const page = parseHtml(html);
  const parts = [...page.querySelectorAll("p, li")].map(textOf);
  const lines = parts.length ? parts : textOf(page.body).split(/\r?\n/);
  return lines
    .map((line) => line.trim())
    .filter((line, index, all) => line && all.indexOf(line) === index);
};

export const readSpecification = (html) =>
  [...parseHtml(html).querySelectorAll(".index-row")]
    .map((row) => [
      textOf(row.querySelector(".index-rowKey")),
      textOf(row.querySelector(".index-rowValue")),
    ])
    .filter(([key, value]) => key && value && value !== "NA");
