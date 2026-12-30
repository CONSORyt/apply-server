import { describe, expect, it } from 'vitest';
import {
  applicationPayloadSchema,
  formatApplicationNumber,
  isAllowedChannelUrl,
  normalizeNick,
  reviewApplicationSchema,
} from './application';

const validPayload = {
  minecraftNick: 'Notch_2026',
  age: 20,
  email: 'Player@Example.com',
  discord: 'player#1234',
  timezone: 'UTC+3 (Москва)',
  experience: 'Играю в Minecraft с 2014 года, участвовал в нескольких SMP-проектах.',
  weeklyHours: 20,
  channelUrl: 'youtube.com/@player',
  subscribers: 1250,
  platformActivity: 'Выпускаю по два видео в неделю и провожу стримы на Twitch.',
  motivation:
    'Хочу попасть на Golden Craft, чтобы играть в долгосрочном SMP и снимать интересный контент.',
  about:
    'Мне 20 лет, учусь на программиста, люблю строительство и PvP. Играю честно и умею работать в команде.',
  rulesAccepted: true,
  honeypot: '',
  submissionId: '8ca0b4b9-8b26-4b1c-9f31-8f7f1f5e0a11',
};

describe('applicationPayloadSchema', () => {
  it('принимает корректную заявку и нормализует данные', () => {
    const parsed = applicationPayloadSchema.parse(validPayload);
    expect(parsed.minecraftNick).toBe('Notch_2026');
    expect(parsed.email).toBe('player@example.com');
    expect(parsed.channelUrl).toBe('https://youtube.com/@player');
    expect(parsed.subscribers).toBe(1250);
  });

  it('не принимает пустые обязательные поля', () => {
    const result = applicationPayloadSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors;
      expect(errors.minecraftNick?.length).toBeTruthy();
      expect(errors.email?.length).toBeTruthy();
      expect(errors.age?.length).toBeTruthy();
      expect(errors.subscribers?.length).toBeTruthy();
      expect(errors.rulesAccepted?.length).toBeTruthy();
    }
  });

  it('проверяет формат Minecraft-ника', () => {
    expect(applicationPayloadSchema.safeParse({ ...validPayload, minecraftNick: 'ab' }).success).toBe(
      false,
    );
    expect(
      applicationPayloadSchema.safeParse({ ...validPayload, minecraftNick: 'Игрок' }).success,
    ).toBe(false);
    expect(
      applicationPayloadSchema.safeParse({ ...validPayload, minecraftNick: 'a'.repeat(17) })
        .success,
    ).toBe(false);
  });

  it('проверяет email', () => {
    expect(applicationPayloadSchema.safeParse({ ...validPayload, email: 'not-an-email' }).success).toBe(
      false,
    );
  });

  it('разрешает 0 подписчиков, но не пустое значение', () => {
    expect(applicationPayloadSchema.safeParse({ ...validPayload, subscribers: 0 }).success).toBe(
      true,
    );
    expect(applicationPayloadSchema.safeParse({ ...validPayload, subscribers: '' }).success).toBe(
      false,
    );
  });

  it('отклоняет неподдерживаемые видеоплатформы', () => {
    expect(
      applicationPayloadSchema.safeParse({
        ...validPayload,
        channelUrl: 'https://example.com/channel',
      }).success,
    ).toBe(false);
  });

  it('требует согласие с правилами', () => {
    expect(
      applicationPayloadSchema.safeParse({ ...validPayload, rulesAccepted: false }).success,
    ).toBe(false);
  });

  it('блокирует заполненную honeypot-ловушку', () => {
    expect(
      applicationPayloadSchema.safeParse({ ...validPayload, honeypot: 'spam' }).success,
    ).toBe(false);
  });

  it('требует UUID отправки', () => {
    expect(
      applicationPayloadSchema.safeParse({ ...validPayload, submissionId: '123' }).success,
    ).toBe(false);
  });
});

describe('reviewApplicationSchema', () => {
  it('принимает смену статуса', () => {
    expect(
      reviewApplicationSchema.safeParse({ applicationId: 'abc', status: 'accepted' }).success,
    ).toBe(true);
  });

  it('не принимает пустое изменение', () => {
    expect(reviewApplicationSchema.safeParse({ applicationId: 'abc' }).success).toBe(false);
  });
});

describe('helpers', () => {
  it('нормализует ник для проверки дублей', () => {
    expect(normalizeNick('  Notch_2026 ')).toBe('notch_2026');
  });

  it('форматирует номер заявки', () => {
    expect(formatApplicationNumber(1)).toBe('GC3-0001');
    expect(formatApplicationNumber(1234)).toBe('GC3-1234');
    expect(formatApplicationNumber(0)).toBe('GC3-0001');
  });

  it('понимает ссылки YouTube и Twitch', () => {
    expect(isAllowedChannelUrl('https://www.youtube.com/@player')).toBe(true);
    expect(isAllowedChannelUrl('https://youtu.be/abc')).toBe(true);
    expect(isAllowedChannelUrl('https://twitch.tv/player')).toBe(true);
    expect(isAllowedChannelUrl('https://kick.com/player')).toBe(false);
    expect(isAllowedChannelUrl('https://youtube.com.evil.example/@player')).toBe(false);
    expect(isAllowedChannelUrl('javascript:alert(1)')).toBe(false);
  });
});
