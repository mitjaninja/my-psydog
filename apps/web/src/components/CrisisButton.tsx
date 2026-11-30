import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

/**
 * «Мне очень плохо» — всегда на главном экране клиента и на каждом гостевом экране.
 * Экран открывается сразу, даже без сети. Гость — без записи: у него нет психолога и согласий.
 */
export function CrisisButton({ guest = false }: { guest?: boolean }) {
  const navigate = useNavigate();
  return (
    <Button
      variant="outline"
      size="block"
      onClick={() => {
        if (!guest) void api('/client/crisis', { method: 'POST' }).catch(() => undefined);
        navigate('/crisis');
      }}
    >
      Мне очень плохо
    </Button>
  );
}
