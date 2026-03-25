import { NestApplicationContextOptions } from '../nest-application-context-options.interface';

/**
 * NestJS 微服务选项类型
 *
 * 定义创建 NestJS 微服务时的配置选项。
 * 这是 NestApplicationContextOptions 的类型别名，
 * 因为微服务使用与应用上下文相同的基础配置选项。
 *
 * @remarks
 * 微服务选项包括从 NestApplicationContextOptions 继承的所有选项：
 * - `logger`: 日志记录器配置
 * - `abortOnError`: 是否在错误时中止进程
 * - `bufferLogs`: 是否缓冲日志
 * - `autoFlushLogs`: 是否自动刷新日志
 * - `preview`: 是否以预览模式运行
 * - `snapshot`: 是否生成依赖图快照
 *
 * 注意：实际创建微服务时，还需要提供传输层特定的选项，
 * 如 `transport`、`options` 等，这些在 `@nestjs/microservices` 包中定义。
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { Transport, MicroserviceOptions } from '@nestjs/microservices';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   // 创建微服务时的完整选项
 *   const app = await NestFactory.createMicroservice<MicroserviceOptions>(
 *     AppModule,
 *     {
 *       // 传输层选项
 *       transport: Transport.TCP,
 *       options: {
 *         host: '127.0.0.1',
 *         port: 3001,
 *       },
 *       // NestMicroserviceOptions (继承自 NestApplicationContextOptions)
 *       logger: ['error', 'warn'],
 *       abortOnError: false,
 *     },
 *   );
 *
 *   await app.listen();
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用不同传输层的微服务配置
 *
 * // Redis 传输
 * const redisOptions = {
 *   transport: Transport.REDIS,
 *   options: {
 *     host: 'localhost',
 *     port: 6379,
 *   },
 *   logger: new MyCustomLogger(),
 * };
 *
 * // Kafka 传输
 * const kafkaOptions = {
 *   transport: Transport.KAFKA,
 *   options: {
 *     client: {
 *       brokers: ['localhost:9092'],
 *     },
 *     consumer: {
 *       groupId: 'my-consumer',
 *     },
 *   },
 *   bufferLogs: true,
 * };
 *
 * // gRPC 传输
 * const grpcOptions = {
 *   transport: Transport.GRPC,
 *   options: {
 *     package: 'hero',
 *     protoPath: join(__dirname, 'hero.proto'),
 *   },
 * };
 * ```
 *
 * @see NestApplicationContextOptions - 基础应用上下文选项
 * @publicApi
 */
export type NestMicroserviceOptions = NestApplicationContextOptions;
