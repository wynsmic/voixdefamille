import type { MailMessage } from '../domain/sign-in';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** French copy: Voix de Famille's customers are French families. */
export function signInEmail(link: string): Omit<MailMessage, 'to'> {
  const href = escapeHtml(link);
  return {
    subject: 'Votre lien de connexion Voix de Famille',
    text: [
      'Bonjour,',
      '',
      'Voici votre lien pour vous connecter à Voix de Famille :',
      link,
      '',
      'Il est valable 15 minutes et ne fonctionne qu’une fois.',
      'Si vous n’êtes pas à l’origine de cette demande, ignorez simplement ce message.',
    ].join('\n'),
    html: `<p>Bonjour,</p>
<p>Voici votre lien pour vous connecter à Voix de Famille :</p>
<p><a href="${href}" style="display:inline-block;padding:12px 20px;background:#6b4f3a;color:#fff;border-radius:8px;text-decoration:none">Me connecter</a></p>
<p style="color:#666">Il est valable 15 minutes et ne fonctionne qu’une fois. Si vous n’êtes pas à l’origine de cette demande, ignorez simplement ce message.</p>`,
  };
}
