import { ConfigService } from '@nestjs/config';

export const createMessagingOptions = (configService: ConfigService) => ({
  url: configService.getOrThrow<string>('rabbitmq.url'),
});
