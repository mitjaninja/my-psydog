import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { PracticeDto } from '@psydog/shared';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Список практик-ссылок: название, коротко о чём и сколько минут (шаг 50). */
export function PracticeLinks({ practices }: { practices: PracticeDto[] }) {
  return (
    <div className="flex flex-col gap-2">
      {practices.map((p) => (
        <Link key={p.id} to={`/practice/${p.id}`}>
          <Card size="sm">
            <CardHeader className="grid-cols-[1fr_auto] items-center gap-x-3">
              <div className="flex flex-col gap-1">
                <CardTitle>{p.title}</CardTitle>
                <CardDescription>{p.summary}</CardDescription>
                <span className="text-sm text-muted-foreground">{p.durationMin} мин</span>
              </div>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </CardHeader>
          </Card>
        </Link>
      ))}
    </div>
  );
}
