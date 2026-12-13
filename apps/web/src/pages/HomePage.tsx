import { useState } from 'react';
import { createRoom } from '../lib/api';
import { adminUrl } from '../lib/routes';

export function HomePage() {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    try {
      const room = await createRoom();
      window.location.assign(adminUrl(room.roomId, room.adminKey));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create a room.');
      setCreating(false);
    }
  };

  return (
    <main className="home">
      <h1 className="home__title">MLBB Tournament Draft</h1>
      <p className="home__lead">
        Run the ban and pick phase from your admin panel and show it live on stream. Bans and picks follow the
        tournament lobby order, one at a time.
      </p>
      <button type="button" className="button button--primary button--large" disabled={creating} onClick={handleCreate}>
        {creating ? 'Creating room…' : 'Create draft room'}
      </button>
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
