// Шаг 49: служебный сброс человека по Telegram ID — чтобы он прошёл всё с начала (бот, выбор роли, онбординг).
// Удаляем профиль клиента или психолога со всем содержимым, а также след из бота.
// Клиенты психолога не удаляются: они остаются с Пушком без психолога (как после шага 25).
import type { PrismaClient } from '@prisma/client';

export interface ResetResult {
  found: boolean;
  role: string | null;
  detachedClients: number;
  deletedInvites: number;
}

export async function resetUser(prisma: PrismaClient, tgId: bigint): Promise<ResetResult> {
  const user = await prisma.user.findUnique({
    where: { tgId },
    include: { psychologist: true, client: true },
  });
  return prisma.$transaction(async (tx) => {
    let detachedClients = 0;
    let deletedInvites = 0;
    if (user?.psychologist) {
      const psyId = user.psychologist.id;
      detachedClients = (
        await tx.client.updateMany({
          where: { psychologistId: psyId },
          data: { psychologistId: null },
        })
      ).count;
      deletedInvites = (await tx.invite.deleteMany({ where: { psychologistId: psyId } })).count;
      await tx.psychologist.delete({ where: { id: psyId } });
    }
    if (user?.client) {
      const where = { clientId: user.client.id };
      await tx.checkin.deleteMany({ where });
      await tx.completion.deleteMany({ where });
      await tx.assignment.deleteMany({ where });
      await tx.consent.deleteMany({ where });
      await tx.crisisEvent.deleteMany({ where });
      await tx.survey.deleteMany({ where });
      await tx.client.delete({ where: { id: user.client.id } });
    }
    // След из бота: ветка, метки, события — бот снова поздоровается как с новым
    await tx.event.deleteMany({ where: { tgId } });
    await tx.leadSource.deleteMany({ where: { tgId } });
    await tx.lead.deleteMany({ where: { tgId } });
    if (user) await tx.user.delete({ where: { id: user.id } });
    return { found: Boolean(user), role: user?.role ?? null, detachedClients, deletedInvites };
  });
}
