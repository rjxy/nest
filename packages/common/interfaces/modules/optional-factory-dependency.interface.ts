import { InjectionToken } from './injection-token.interface';

/**
 * 可选工厂依赖类型定义
 *
 * @description
 * 可选工厂依赖（Optional Factory Dependency）用于在工厂提供者的 `inject` 数组中
 * 声明一个可选的依赖项。当该依赖项在容器中不存在时，不会抛出错误，
 * 而是将 `undefined` 传递给工厂函数。
 *
 * 这在以下场景中非常有用：
 * - 某些配置服务可能不存在
 * - 可选的插件或扩展功能
 * - 渐进式功能增强
 * - 测试环境中模拟缺失的依赖
 *
 * @usageNotes
 *
 * ### 基本用法
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'DATABASE_CONNECTION',
 *       useFactory: (config?: ConfigService) => {
 *         // config 可能为 undefined
 *         const host = config?.get('DB_HOST') ?? 'localhost';
 *         const port = config?.get('DB_PORT') ?? 5432;
 *
 *         return new DatabaseConnection({ host, port });
 *       },
 *       inject: [
 *         // 使用 OptionalFactoryDependency 声明可选依赖
 *         { token: ConfigService, optional: true },
 *       ],
 *     },
 *   ],
 * })
 * export class DatabaseModule {}
 * ```
 *
 * ### 混合必需和可选依赖
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'ENHANCED_LOGGER',
 *       useFactory: (
 *         baseLogger: LoggerService,       // 必需依赖
 *         metrics?: MetricsService,        // 可选依赖
 *         tracer?: TracingService,         // 可选依赖
 *       ) => {
 *         const logger = new EnhancedLogger(baseLogger);
 *
 *         // 如果指标服务可用，启用指标收集
 *         if (metrics) {
 *           logger.enableMetrics(metrics);
 *         }
 *
 *         // 如果追踪服务可用，启用分布式追踪
 *         if (tracer) {
 *           logger.enableTracing(tracer);
 *         }
 *
 *         return logger;
 *       },
 *       inject: [
 *         LoggerService, // 必需：直接使用令牌
 *         { token: MetricsService, optional: true }, // 可选
 *         { token: TracingService, optional: true }, // 可选
 *       ],
 *     },
 *   ],
 * })
 * export class LoggerModule {}
 * ```
 *
 * ### 使用字符串令牌的可选依赖
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: 'CACHE_SERVICE',
 *       useFactory: (redisConfig?: RedisConfig) => {
 *         if (redisConfig) {
 *           // 如果 Redis 配置存在，使用 Redis 缓存
 *           return new RedisCacheService(redisConfig);
 *         }
 *         // 否则使用内存缓存作为后备
 *         return new MemoryCacheService();
 *       },
 *       inject: [
 *         { token: 'REDIS_CONFIG', optional: true },
 *       ],
 *     },
 *   ],
 * })
 * export class CacheModule {}
 * ```
 *
 * ### 动态模块中的可选依赖
 *
 * ```typescript
 * import { Module, DynamicModule } from '@nestjs/common';
 *
 * @Module({})
 * export class NotificationModule {
 *   static register(): DynamicModule {
 *     return {
 *       module: NotificationModule,
 *       providers: [
 *         {
 *           provide: 'NOTIFICATION_SERVICE',
 *           useFactory: (
 *             emailService?: EmailService,
 *             smsService?: SmsService,
 *             pushService?: PushService,
 *           ) => {
 *             const channels = [];
 *
 *             if (emailService) channels.push(emailService);
 *             if (smsService) channels.push(smsService);
 *             if (pushService) channels.push(pushService);
 *
 *             return new NotificationService(channels);
 *           },
 *           inject: [
 *             { token: EmailService, optional: true },
 *             { token: SmsService, optional: true },
 *             { token: PushService, optional: true },
 *           ],
 *         },
 *       ],
 *       exports: ['NOTIFICATION_SERVICE'],
 *     };
 *   }
 * }
 * ```
 *
 * ### 与 @Optional() 装饰器的区别
 *
 * ```typescript
 * // 方式一：使用 @Optional() 装饰器（用于类的构造函数注入）
 * @Injectable()
 * export class MyService {
 *   constructor(
 *     @Optional() @Inject('CONFIG') private config?: ConfigService,
 *   ) {}
 * }
 *
 * // 方式二：使用 OptionalFactoryDependency（用于工厂提供者）
 * const provider = {
 *   provide: 'MY_SERVICE',
 *   useFactory: (config?: ConfigService) => new MyService(config),
 *   inject: [{ token: 'CONFIG', optional: true }],
 * };
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers#factory-providers-usefactory
 * @see InjectionToken
 *
 * @publicApi
 */
export type OptionalFactoryDependency = {
  /**
   * 依赖项的注入令牌
   *
   * @description
   * 用于标识要注入的依赖项的令牌。
   * 可以是字符串、Symbol、类或抽象类。
   *
   * @example
   * ```typescript
   * // 使用类作为令牌
   * { token: ConfigService, optional: true }
   *
   * // 使用字符串作为令牌
   * { token: 'DATABASE_CONFIG', optional: true }
   *
   * // 使用 Symbol 作为令牌
   * { token: CACHE_OPTIONS, optional: true }
   * ```
   */
  token: InjectionToken;

  /**
   * 是否为可选依赖
   *
   * @description
   * 当设置为 `true` 时，如果依赖项不存在于容器中，
   * 工厂函数将收到 `undefined` 而不是抛出错误。
   *
   * 当设置为 `false` 时，行为与普通依赖相同，
   * 依赖项必须存在，否则会抛出 "Cannot find provider" 错误。
   *
   * @example
   * ```typescript
   * inject: [
   *   { token: RequiredService, optional: false }, // 必需的，等同于直接写 RequiredService
   *   { token: OptionalService, optional: true },  // 可选的
   * ]
   * ```
   */
  optional: boolean;
};
