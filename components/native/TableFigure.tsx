// One shared rendering for a content-defined table (figure.rpm-figure markup),
// so every page that draws one uses the same classes and DOM.
type TableSpec = {
  caption: string;
  columns: string[];
  rows: { cells: string[] }[];
  lastCheckedAt?: string;
};

export default function TableFigure({ table }: { table: TableSpec }) {
  return (
    <figure className="rpm-figure">
      <figcaption>{table.caption}</figcaption>
      {table.lastCheckedAt ? (
        <p className="table-note">
          checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
        </p>
      ) : null}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {table.columns.map((col) => (
                <th key={col} scope="col">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.cells[0]}>
                {row.cells.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
