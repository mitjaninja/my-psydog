import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

/**
 * «Мне очень плохо» — только внизу главного экрана клиента (шаг 40: с остальных экранов убрана).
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
