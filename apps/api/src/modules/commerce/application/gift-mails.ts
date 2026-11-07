import type { MailMessage } from '../../identity/domain/sign-in';
import type { PaidOrder } from '../domain/checkout';

// Draft copy (customer-facing text is validated by the founder before launch).

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

const dateFr = (d: Date) =>
  d.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  });

type Gift = NonNullable<PaidOrder['giftCard']>;

export function buyerConfirmation(
  order: PaidOrder,
  gift: Gift,
  printUrl: string,
): Omit<MailMessage, 'to'> {
  const scheduled =
    gift.sendToEmail && gift.sendAt
      ? `Il sera envoyé à ${gift.sendToEmail} le ${dateFr(gift.sendAt)}.`
      : gift.sendToEmail
        ? `Il vient d’être envoyé à ${gift.sendToEmail}.`
        : 'Vous pouvez l’imprimer ou le transférer quand vous le souhaitez.';
  const text = [
    `Bonjour${order.buyerName ? ` ${order.buyerName}` : ''},`,
    '',
    `Merci pour votre commande (${euros(order.totalCents)}). Voici le bon cadeau pour ${gift.recipientName} :`,
    '',
    `Code : ${gift.code}`,
    `Bon cadeau à imprimer : ${printUrl}`,
    '',
    scheduled,
    `Le bon est valable jusqu’au ${dateFr(gift.expiresAt)}.`,
    '',
    'Pour commencer, il suffira de nous indiquer le prénom et le numéro de téléphone de la personne qui racontera.',
  ].join('\n');
  const html = `<p>Bonjour${order.buyerName ? ` ${escapeHtml(order.buyerName)}` : ''},</p>
<p>Merci pour votre commande (${euros(order.totalCents)}). Voici le bon cadeau pour <strong>${escapeHtml(gift.recipientName)}</strong> :</p>
<p style="font-size:20px;letter-spacing:2px"><strong>${escapeHtml(gift.code)}</strong></p>
<p><a href="${escapeHtml(printUrl)}">Imprimer le bon cadeau</a></p>
<p>${escapeHtml(scheduled)} Le bon est valable jusqu’au ${dateFr(gift.expiresAt)}.</p>`;
  return { subject: `Votre bon cadeau pour ${gift.recipientName}`, text, html };
}

export function recipientGift(gift: Gift, printUrl: string): Omit<MailMessage, 'to'> {
  const from = gift.senderName ?? 'Un proche';
  const text = [
    `Bonjour,`,
    '',
    `${from} vous offre « Le livre de sa vie » avec Voix de Famille, pour ${gift.recipientName}.`,
    ...(gift.message ? ['', `« ${gift.message} »`] : []),
    '',
    `Code du bon cadeau : ${gift.code}`,
    `Le bon cadeau : ${printUrl}`,
  ].join('\n');
  const html = `<p>Bonjour,</p>
<p>${escapeHtml(from)} vous offre « Le livre de sa vie » avec Voix de Famille, pour <strong>${escapeHtml(gift.recipientName)}</strong>.</p>
${gift.message ? `<blockquote>${escapeHtml(gift.message).replace(/\n/g, '<br>')}</blockquote>` : ''}
<p>Code du bon cadeau : <strong>${escapeHtml(gift.code)}</strong></p>
<p><a href="${escapeHtml(printUrl)}">Voir le bon cadeau</a></p>`;
  return { subject: `${from} vous offre un cadeau`, text, html };
}
