export function Placeholder({ title, owner }: { title: string; owner: string }) {
  return (
    <section>
      <h1>{title}</h1>
      <p className="muted">Placeholder page. Owner: {owner}. Build it in <code>src/features/</code> and swap it into <code>src/routes.tsx</code>.</p>
    </section>
  );
}
