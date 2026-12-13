import { parseRoute } from './lib/routes';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import { OverlayPage } from './pages/OverlayPage';

export function App() {
  const route = parseRoute(window.location);
  switch (route.name) {
    case 'admin':
      return <AdminPage roomId={route.roomId} />;
    case 'overlay':
      return <OverlayPage roomId={route.roomId} />;
    default:
      return <HomePage />;
  }
}
