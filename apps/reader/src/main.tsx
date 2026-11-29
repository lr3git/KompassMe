import { render } from 'preact';

function ComingSoon() {
  return (
    <main
      style={{
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
        padding: '32px',
        boxSizing: 'border-box',
        textAlign: 'center',
      }}
    >
      <img src="./favicon.svg" width={120} height={120} alt="" />
      <h1 style={{ margin: 0, fontSize: '40px' }}>KompassMe</h1>
      <p data-testid="status" style={{ margin: 0, fontSize: '22px', color: '#5b6672' }}>
        Kommt bald · coming soon
      </p>
      <p style={{ margin: 0, fontSize: '17px', color: '#5b6672', maxWidth: '520px' }}>
        Eine kostenlose Lern-App für Kinder. Alles bleibt auf dem Gerät.
      </p>
    </main>
  );
}

render(<ComingSoon />, document.getElementById('app')!);
