import { render } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../../../packages/ui/src/index.ts';
import { Done, Home, MapScreen, Session, Who, type ChildNav } from './child.tsx';
import { CHILDREN, type Child } from './data.ts';
import { Kit } from './kit.tsx';
import { AddPack, Gate, Overview } from './parent.tsx';
import { PICTURES } from './pictures.ts';
import { Studio } from './studio.tsx';

type Area = 'child' | 'parent' | 'studio' | 'kit';
type ParentNav = 'gate' | 'overview' | 'add';

function App() {
  const [area, setArea] = useState<Area>('child');
  const [nav, setNav] = useState<ChildNav>({ s: 'who' });
  const [child, setChild] = useState<Child>(CHILDREN[0]);
  const [pnav, setPnav] = useState<ParentNav>('gate');
  const go = (n: ChildNav, c?: Child) => {
    if (c) setChild(c);
    setNav(n);
    scrollTo(0, 0);
  };
  const tab = (a: Area, label: string, icon: Parameters<typeof Icon>[0]['name']) => (
    <button
      type="button"
      class={`proto__tab ${area === a ? 'is-on' : ''}`}
      aria-pressed={area === a}
      onClick={() => setArea(a)}
    >
      <Icon name={icon} size={18} />
      {label}
    </button>
  );
  return (
    <>
      <div class="proto" role="banner">
        <span class="proto__label">Prototyp · nichts wird gespeichert</span>
        <div class="row gap6">
          {tab('child', 'Kind', 'star')}
          {tab('parent', 'Eltern', 'lock')}
          {tab('studio', 'Lern-Studio', 'sparkle')}
          {tab('kit', 'Bausteine', 'doc')}
        </div>
      </div>
      <div class={area === 'child' ? 'density-child app' : 'density-parent app'}>
        {area === 'child' && nav.s === 'who' && <Who go={go} />}
        {area === 'child' && nav.s === 'home' && (
          <Home
            child={child}
            go={go}
            openParent={() => {
              setPnav('gate');
              setArea('parent');
            }}
          />
        )}
        {area === 'child' && nav.s === 'session' && (
          <Session key={nav.pack} packNo={nav.pack} child={child} go={go} />
        )}
        {area === 'child' && nav.s === 'done' && <Done nav={nav} child={child} go={go} />}
        {area === 'child' && nav.s === 'map' && (
          <MapScreen packNo={nav.pack} child={child} go={go} />
        )}
        {area === 'parent' && pnav === 'gate' && (
          <Gate onOpen={() => setPnav('overview')} onCancel={() => setArea('child')} />
        )}
        {area === 'parent' && pnav === 'overview' && (
          <Overview onBack={() => setArea('child')} onAdd={() => setPnav('add')} />
        )}
        {area === 'parent' && pnav === 'add' && <AddPack onClose={() => setPnav('overview')} />}
        {area === 'studio' && <Studio onBack={() => setArea('child')} />}
        {area === 'kit' && <Kit pictures={PICTURES} />}
      </div>
    </>
  );
}

render(<App />, document.getElementById('app')!);
