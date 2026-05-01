import { useEffect, useState } from 'react';

type HealthResponse = { status: string; timestamp: string };

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setError('Backend unreachable — is the API running?'));
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 640, margin: '80px auto', padding: '0 24px' }}>
      <h1 style={{ fontSize: '1.75rem', marginBottom: 8 }}>React · NestJS · Oracle XE</h1>
      <p style={{ color: '#666', marginBottom: 32 }}>Development environment is running.</p>

      <section>
        <h2 style={{ fontSize: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#888' }}>
          Backend Health
        </h2>
        {error && <p style={{ color: '#c00' }}>{error}</p>}
        {health && (
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <tbody>
              {Object.entries(health).map(([k, v]) => (
                <tr key={k} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '8px 0', fontWeight: 600, width: 120 }}>{k}</td>
                  <td style={{ padding: '8px 0', color: '#333' }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!health && !error && <p style={{ color: '#999' }}>Checking…</p>}
      </section>

      <section style={{ marginTop: 48 }}>
        <h2 style={{ fontSize: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#888' }}>
          Quick Links
        </h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          <li style={{ padding: '6px 0' }}>
            <a href="http://localhost:3000/docs" target="_blank" rel="noreferrer">
              Swagger API Docs
            </a>
            {' '}— interactive REST documentation
          </li>
          <li style={{ padding: '6px 0' }}>
            <a href="http://localhost:5501/em" target="_blank" rel="noreferrer">
              Oracle EM Express
            </a>
            {' '}— database admin UI
          </li>
        </ul>
      </section>
    </main>
  );
}

export default App;
