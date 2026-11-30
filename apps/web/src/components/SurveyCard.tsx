// Шаг 20 (Ф10): карточка опроса на главном. «Не сейчас» — через 3 дня, второй отказ закрывает.
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

export function SurveyCard({ wave }: { wave: 14 | 28 }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const snooze = useMutation({
    mutationFn: () =>
      api('/client/survey/snooze', { method: 'POST', body: JSON.stringify({ wave }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['client', 'home'] }),
  });
  return (
    <div className="flex flex-col gap-2.5 rounded-[32px] border-[1.5px] border-primary/20 bg-card p-4 shadow-card">
      <p className="text-lg leading-snug">Можно спросить, как тебе с Пушком? Это две минуты.</p>
      <div className="grid grid-cols-2 items-center gap-2">
        <Button size="lg" onClick={() => navigate(`/survey/${wave}`)}>
          Давай
        </Button>
        <Button
          size="lg"
          variant="ghost"
          className="text-muted-foreground"
          disabled={snooze.isPending}
          onClick={() => snooze.mutate()}
        >
          Не сейчас
        </Button>
      </div>
    </div>
  );
}
