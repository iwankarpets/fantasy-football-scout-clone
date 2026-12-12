import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter, createLogger } from '@app/common';
import { AppModule } from './app.module';

const logger = createLogger('notification-service');

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(logger);
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();

  if (process.env.NODE_ENV !== 'production') {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Notification service')
        .setDescription('Telegram bot and notification delivery')
        .setVersion('1.0')
        .addApiKey({ type: 'apiKey', name: 'x-internal-key', in: 'header' }, 'internal-key')
        .build(),
    );
    SwaggerModule.setup('docs', app, document);
  }

  const port = app.get(ConfigService).getOrThrow<number>('port');
  await app.listen(port);
  logger.log(`Service started on port ${port}`, 'Bootstrap');
}

bootstrap().catch((error) => {
  logger.fatal(error, 'Bootstrap');
  process.exit(1);
});
