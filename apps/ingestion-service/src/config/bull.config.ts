import { ConfigService } from '@nestjs/config';

export const createBullOptions = (configService: ConfigService) => ({
  connection: {
    host: configService.getOrThrow<string>('redis.host'),
    port: configService.getOrThrow<number>('redis.port'),
    password: configService.get<string>('redis.password'),
    tls: configService.get<object>('redis.tls'),
  },
});
