/** The headers of a response, of an example or of a handshake. */
export function HeaderTable({ label, headers }: Readonly<{ label: string; headers: readonly Readonly<{ name: string; value: string }>[] }>) {
  return (
    <table className="runner-headers" aria-label={label}>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Value</th>
        </tr>
      </thead>
      <tbody>
        {headers.map((header, index) => (
          <tr key={index}>
            <td>{header.name}</td>
            <td>{header.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
