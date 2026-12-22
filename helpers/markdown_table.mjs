// Draws a Markdown table as text.

/**
 * Return a Markdown table, each column padded to its widest cell. `rows` holds
 * arrays of text with the same number of cells, and the first row is the
 * header.
 */
export function markdownTable(rows) {
  const widths = rows[0].map((_, column) =>
    Math.max(...rows.map((row) => row[column].length)),
  );
  const line = (row) =>
    `| ${row.map((cell, column) => cell.padEnd(widths[column])).join(" | ")} |`;
  const [header, ...body] = rows;

  return [
    line(header),
    line(widths.map((width) => "-".repeat(width))),
    ...body.map(line),
  ].join("\n");
}
