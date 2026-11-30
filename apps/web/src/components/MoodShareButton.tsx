// Ф9: «Поделиться настроением» — после практики и после чек-ина. Для «испуган» кнопки нет.
import { useNavigate } from 'react-router-dom';
import type { Mood } from '@psydog/shared';
import { Button } from '@/components/ui/button';

export const SHARE_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><g opacity=".5"><path d="M8.47 12.95a.75.75 0 0 1 1.04-.22l5.8 3.78a.75.75 0 1 1-.82 1.26l-5.8-3.78a.75.75 0 0 1-.22-1.04Z"/><path d="M8.47 11.05a.75.75 0 0 1 .22-1.04l5.8-3.78a.75.75 0 1 1 .82 1.26l-5.8 3.78a.75.75 0 0 1-1.04-.22Z"/></g><circle cx="17" cy="18.5" r="3.25"/><circle cx="7" cy="12" r="3.25"/><circle cx="17" cy="5.5" r="3.25"/></g></svg>`;

export function MoodShareButton({ mood }: { mood: Mood }) {
  const navigate = useNavigate();
  if (mood === 'SCARED') return null;
  return (
    <Button
      size="block"
      variant="outline"
      onClick={() => navigate('/mood-share', { state: { mood } })}
    >
      <span className="flex" aria-hidden dangerouslySetInnerHTML={{ __html: SHARE_ICON }} />
      Поделиться настроением
    </Button>
  );
}
