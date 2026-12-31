import { describe, expect, it } from 'vitest';
import { buildDecisionEmail, type EmailBrandConfig } from './templates';

const config: EmailBrandConfig = {
  siteUrl: 'https://goldencraft.fun',
  supportEmail: 'supp-goldencraft@outlook.com',
  discordUrl: 'https://discord.gg/private-test',
  telegramUrl: 'https://t.me/+private-test',
  cooldownHours: 24,
};

const base = {
  applicationNumber: 'GC3-0007',
  minecraftNick: 'TestPlayer_GC',
  moderatorComment: 'Отличная заявка <b>и</b> мотивация.',
};

describe('buildDecisionEmail', () => {
  it('includes private community links only in the accepted email', () => {
    const accepted = buildDecisionEmail({ ...base, status: 'accepted' }, config);
    const rejected = buildDecisionEmail({ ...base, status: 'rejected' }, config);

    expect(accepted.subject).toContain('одобрена');
    expect(accepted.html).toContain(config.discordUrl);
    expect(accepted.html).toContain(config.telegramUrl);
    expect(accepted.text).toContain(config.discordUrl);
    expect(accepted.text).toContain(config.telegramUrl);

    expect(rejected.subject).toContain('отклонена');
    expect(rejected.html).not.toContain(config.discordUrl);
    expect(rejected.html).not.toContain(config.telegramUrl);
    expect(rejected.text).not.toContain(config.discordUrl);
    expect(rejected.text).not.toContain(config.telegramUrl);
  });

  it('renders player data and escapes the moderator comment', () => {
    const accepted = buildDecisionEmail({ ...base, status: 'accepted' }, config);
    expect(accepted.html).toContain('TestPlayer_GC');
    expect(accepted.html).toContain('GC3-0007');
    expect(accepted.html).toContain('Отличная заявка &lt;b&gt;и&lt;/b&gt; мотивация.');
    expect(accepted.html).not.toContain('<b>и</b>');
  });

  it('mentions the reapplication cooldown in the rejected email', () => {
    const rejected = buildDecisionEmail(
      { ...base, status: 'rejected', moderatorComment: '' },
      { ...config, cooldownHours: 48 },
    );
    expect(rejected.html).toContain('48 часов');
    expect(rejected.text).toContain('48 часов');
    expect(rejected.html).toContain('https://goldencraft.fun/apply');
    expect(rejected.html).toContain('Комментарий не указан.');
  });

  it('uses the correct Russian plural form for the cooldown', () => {
    const oneHour = buildDecisionEmail(
      { ...base, status: 'rejected' },
      { ...config, cooldownHours: 1 },
    );
    expect(oneHour.text).toContain('1 час');
    expect(oneHour.text).not.toContain('1 часов');
  });
});
