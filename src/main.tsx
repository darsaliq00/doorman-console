import { render } from 'preact';
import { App } from './App';
import { startPwa } from './pwa';
import './ui/tokens.css';
import './ui/app.css';

render(<App />, document.getElementById('app')!);
startPwa();
