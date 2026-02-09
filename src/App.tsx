import { SrikaProvider } from './context/SrikaContext';
import { EngineProvider } from './context/EngineContext';
import { MainScreen } from './components_legacy/MainScreen';
import { GameOverlay } from './components/GameOverlay';

function App() {
    // Basic hash routing for Electron secondary window
    if (window.location.hash === '#overlay') {
        return <GameOverlay />;
    }

    return (
        <SrikaProvider>
            <EngineProvider>
                <MainScreen />
            </EngineProvider>
        </SrikaProvider>
    );
}

export default App;
