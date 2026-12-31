import { MINECRAFT_VERSION, SERVER_IP } from '../../../shared/constants';

export interface DecisionEmailData {
  applicationNumber: string;
  minecraftNick: string;
  status: 'accepted' | 'rejected';
  moderatorComment: string;
}

export interface EmailBrandConfig {
  siteUrl: string;
  supportEmail: string;
  discordUrl: string;
  telegramUrl: string;
  cooldownHours: number;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}

function multiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

function pluralHours(hours: number): string {
  const mod10 = hours % 10;
  const mod100 = hours % 100;
  if (mod10 === 1 && mod100 !== 11) return `${hours} час`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${hours} часа`;
  return `${hours} часов`;
}

function goldButton(href: string, label: string): string {
  return `<a href="${escapeAttr(href)}" style="display:inline-block;background:#FFC928;color:#0A0A0A;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;padding:14px 24px;border-radius:999px;letter-spacing:.2px;">${escapeHtml(label)}</a>`;
}

function secondaryButton(href: string, label: string): string {
  return `<a href="${escapeAttr(href)}" style="display:inline-block;background:#151515;color:#FFC928;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;padding:13px 22px;border-radius:999px;border:1px solid #3A2F0B;letter-spacing:.2px;">${escapeHtml(label)}</a>`;
}

function shell(content: string, preheader: string): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <title>Golden Craft Season 3</title>
</head>
<body style="margin:0;padding:0;background:#060606;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#060606;">
    <tr>
      <td align="center" style="padding:36px 14px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#0C0C0C;border:1px solid #232323;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:26px 32px;border-bottom:1px solid #222222;background:#0A0A0A;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-family:Arial,Helvetica,sans-serif;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="width:38px;height:38px;background:#FFC928;border-radius:10px;text-align:center;vertical-align:middle;font-family:Arial,Helvetica,sans-serif;font-size:21px;font-weight:800;color:#0A0A0A;">G</td>
                        <td style="padding-left:12px;">
                          <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:800;letter-spacing:2.2px;color:#F4F4F4;">GOLDEN CRAFT</div>
                          <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:2.8px;color:#8C8C8C;padding-top:3px;">SEASON III</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="font-family:'Courier New',monospace;font-size:11px;color:#6F6F6F;">MINECRAFT ${MINECRAFT_VERSION}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 32px 12px 32px;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding:26px 32px 30px 32px;border-top:1px solid #1E1E1E;">
              <p style="margin:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:#777777;">
                Это автоматическое письмо сайта Golden Craft. Отвечать на него не нужно — для связи используйте
                <a href="mailto:${escapeAttr('supp-goldencraft@outlook.com')}" style="color:#C5A54A;text-decoration:none;">supp-goldencraft@outlook.com</a>.
              </p>
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:#5E5E5E;">
                ${SERVER_IP} · <a href="https://goldencraft.fun" style="color:#8C8C8C;text-decoration:none;">goldencraft.fun</a>
              </p>
            </td>
          </tr>
        </table>
        <p style="margin:18px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#4A4A4A;">
          © 2026 Golden Craft. Все права защищены.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function acceptedContent(data: DecisionEmailData, config: EmailBrandConfig): string {
  const comment = data.moderatorComment.trim();
  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px 0;">
      <tr>
        <td style="background:#12331F;border:1px solid #1E6B3A;border-radius:999px;padding:8px 14px;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:800;letter-spacing:1.8px;color:#68E39B;">
          ЗАЯВКА ОДОБРЕНА
        </td>
      </tr>
    </table>
    <h1 style="margin:0 0 10px 0;font-family:Arial,Helvetica,sans-serif;font-size:30px;line-height:1.22;font-weight:800;color:#F6F6F6;">
      Добро пожаловать,<br /><span style="color:#FFC928;">${escapeHtml(data.minecraftNick)}</span>
    </h1>
    <p style="margin:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#A8A8A8;">
      Заявка <strong style="color:#E5E5E5;">${escapeHtml(data.applicationNumber)}</strong> на третий сезон Golden Craft одобрена администрацией.
    </p>
    <p style="margin:0 0 24px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.75;color:#CFCFCF;">
      Ниже — данные для входа и дальнейшие шаги. Пожалуйста, прочитайте их внимательно.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#111111;border:1px solid #262626;border-radius:14px;margin:0 0 24px 0;">
      <tr>
        <td style="padding:20px 22px;">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:800;letter-spacing:1.8px;color:#777777;margin-bottom:8px;">КОММЕНТАРИЙ МОДЕРАТОРА</div>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.75;color:#DDDDDD;">
            ${comment ? multiline(comment) : 'Дополнительных комментариев нет. Добро пожаловать в сезон!'}
          </div>
        </td>
      </tr>
    </table>

    <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:800;letter-spacing:1.8px;color:#FFC928;margin:0 0 12px 0;">ЧТО СДЕЛАТЬ ДАЛЬШЕ</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;">
      <tr><td style="padding:0 0 12px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#C9C9C9;"><span style="color:#FFC928;font-weight:800;">01</span>&nbsp;&nbsp;Зайдите в Discord-сервер и напишите администрации, что вы приняты.</td></tr>
      <tr><td style="padding:0 0 12px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#C9C9C9;"><span style="color:#FFC928;font-weight:800;">02</span>&nbsp;&nbsp;Подключитесь к Telegram-каналу сезона, чтобы не пропустить объявления.</td></tr>
      <tr><td style="padding:0 0 12px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#C9C9C9;"><span style="color:#FFC928;font-weight:800;">03</span>&nbsp;&nbsp;Запустите Minecraft ${MINECRAFT_VERSION}, добавьте сервер <strong style="color:#EEEEEE;">${SERVER_IP}</strong> и зайдите под ником <strong style="color:#EEEEEE;">${escapeHtml(data.minecraftNick)}</strong>.</td></tr>
      <tr><td style="padding:0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#C9C9C9;"><span style="color:#FFC928;font-weight:800;">04</span>&nbsp;&nbsp;Ознакомьтесь с правилами на сайте и соблюдайте их.</td></tr>
    </table>

    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
      <tr>
        <td style="padding:0 8px 8px 0;">${goldButton(config.discordUrl, 'Открыть Discord')}</td>
        <td style="padding:0 0 8px 8px;">${secondaryButton(config.telegramUrl, 'Открыть Telegram')}</td>
      </tr>
    </table>

    <p style="margin:0 0 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:#777777;">
      Ссылки на Discord и Telegram персональные: не пересылайте их третьим лицам.
    </p>
    <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:#777777;">
      Вопросы: <a href="mailto:${escapeAttr(config.supportEmail)}" style="color:#C5A54A;text-decoration:none;">${escapeHtml(config.supportEmail)}</a>
    </p>`;
}

function rejectedContent(data: DecisionEmailData, config: EmailBrandConfig): string {
  const comment = data.moderatorComment.trim();
  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px 0;">
      <tr>
        <td style="background:#361B1B;border:1px solid #7A3030;border-radius:999px;padding:8px 14px;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:800;letter-spacing:1.8px;color:#FF9B9B;">
          ЗАЯВКА ОТКЛОНЕНА
        </td>
      </tr>
    </table>
    <h1 style="margin:0 0 10px 0;font-family:Arial,Helvetica,sans-serif;font-size:30px;line-height:1.22;font-weight:800;color:#F6F6F6;">
      Спасибо за интерес,<br /><span style="color:#FFC928;">${escapeHtml(data.minecraftNick)}</span>
    </h1>
    <p style="margin:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#A8A8A8;">
      Заявка <strong style="color:#E5E5E5;">${escapeHtml(data.applicationNumber)}</strong> на третий сезон Golden Craft была рассмотрена.
    </p>
    <p style="margin:0 0 24px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.75;color:#CFCFCF;">
      К сожалению, на этот раз администрация приняла решение об отказе.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#111111;border:1px solid #262626;border-radius:14px;margin:0 0 24px 0;">
      <tr>
        <td style="padding:20px 22px;">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:800;letter-spacing:1.8px;color:#777777;margin-bottom:8px;">КОММЕНТАРИЙ МОДЕРАТОРА</div>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.75;color:#DDDDDD;">
            ${comment ? multiline(comment) : 'Комментарий не указан.'}
          </div>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#0F0F0F;border:1px solid #2A2410;border-radius:14px;margin:0 0 24px 0;">
      <tr>
        <td style="padding:20px 22px;">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:800;letter-spacing:1.8px;color:#FFC928;margin-bottom:8px;">ПОВТОРНАЯ ПОДАЧА</div>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.75;color:#C9C9C9;">
            Вы сможете подать новую заявку не ранее чем через ${pluralHours(config.cooldownHours)}. Перед повторной подачей рекомендуем доработать ответы и внимательнее описать свой опыт.
          </div>
        </td>
      </tr>
    </table>

    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px 0;">
      <tr><td>${secondaryButton(`${config.siteUrl}/apply`, 'Вернуться на сайт')}</td></tr>
    </table>

    <p style="margin:0 0 4px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.7;color:#A8A8A8;">
      Если вы считаете, что произошла ошибка, напишите нам.
    </p>
    <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.7;color:#777777;">
      <a href="mailto:${escapeAttr(config.supportEmail)}" style="color:#C5A54A;text-decoration:none;">${escapeHtml(config.supportEmail)}</a>
    </p>`;
}

export function buildDecisionEmail(data: DecisionEmailData, config: EmailBrandConfig): RenderedEmail {
  const accepted = data.status === 'accepted';
  const subject = accepted
    ? `Golden Craft Season 3 — заявка ${data.applicationNumber} одобрена`
    : `Golden Craft Season 3 — заявка ${data.applicationNumber} отклонена`;

  const preheader = accepted
    ? `Заявка ${data.applicationNumber} одобрена. Добро пожаловать в Golden Craft Season 3!`
    : `Заявка ${data.applicationNumber} отклонена. Узнайте, когда можно подать повторно.`;

  const html = shell(
    accepted ? acceptedContent(data, config) : rejectedContent(data, config),
    preheader,
  );

  const textLines = accepted
    ? [
        'GOLDEN CRAFT · SEASON III',
        '',
        `Заявка ${data.applicationNumber} одобрена.`,
        `Игрок: ${data.minecraftNick}`,
        '',
        'Комментарий модератора:',
        data.moderatorComment.trim() || 'Дополнительных комментариев нет.',
        '',
        'Что сделать дальше:',
        '1. Зайдите в Discord и напишите администрации.',
        `2. Discord: ${config.discordUrl}`,
        `3. Telegram: ${config.telegramUrl}`,
        `4. Подключитесь к ${SERVER_IP} (Minecraft ${MINECRAFT_VERSION}) под ником ${data.minecraftNick}.`,
        '5. Ознакомьтесь с правилами на сайте.',
        '',
        'Ссылки на Discord и Telegram персональные — не пересылайте их третьим лицам.',
        '',
        `Сайт: ${config.siteUrl}`,
        `Поддержка: ${config.supportEmail}`,
      ]
    : [
        'GOLDEN CRAFT · SEASON III',
        '',
        `Заявка ${data.applicationNumber} отклонена.`,
        `Игрок: ${data.minecraftNick}`,
        '',
        'Комментарий модератора:',
        data.moderatorComment.trim() || 'Комментарий не указан.',
        '',
        `Повторная заявка будет доступна не ранее чем через ${pluralHours(config.cooldownHours)}.`,
        '',
        `Сайт: ${config.siteUrl}/apply`,
        `Поддержка: ${config.supportEmail}`,
      ];

  return { subject, html, text: textLines.join('\n') };
}
