/**
 * @fileoverview Global 全局模块装饰器
 *
 * @Global() 装饰器用于将模块声明为全局作用域。
 * 全局模块的导出内容在整个应用中都可用，无需在每个模块中重复导入。
 *
 * 核心概念:
 * - 默认行为: NestJS 模块默认是局部作用域的
 * - 全局模块: 一旦导入根模块，其导出的提供者全局可用
 * - 单例模式: 全局模块的提供者在整个应用中共享同一个实例
 *
 * 使用场景:
 * - 配置服务（ConfigService）
 * - 日志服务（LoggerService）
 * - 数据库连接
 * - 缓存服务
 * - 通用工具服务
 *
 * 注意事项:
 * - 避免滥用全局模块，这会降低模块的封装性
 * - 全局模块只需在根模块中导入一次
 * - 建议只将真正需要全局访问的模块设为全局
 *
 * 元数据存储:
 * - GLOBAL_MODULE_METADATA: 标记模块为全局模块
 */

import { GLOBAL_MODULE_METADATA } from '../../constants';

/**
 * @Global() 装饰器
 *
 * 将模块声明为全局作用域。
 * 全局模块的导出内容在整个应用中都可直接注入，无需显式导入该模块。
 *
 * @returns ClassDecorator 类装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 全局配置模块
 *
 * @Global()  // 声明为全局模块
 * @Module({
 *   providers: [ConfigService],
 *   exports: [ConfigService],
 * })
 * export class ConfigModule {}
 *
 * // 根模块中导入一次
 * @Module({
 *   imports: [ConfigModule],
 * })
 * export class AppModule {}
 *
 * // 任何其他模块都可以直接注入 ConfigService，无需导入 ConfigModule
 * @Injectable()
 * export class UsersService {
 *   constructor(private readonly configService: ConfigService) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 全局数据库模块
 *
 * @Global()
 * @Module({
 *   providers: [
 *     {
 *       provide: 'DATABASE_CONNECTION',
 *       useFactory: async (config: ConfigService) => {
 *         return await createConnection(config.get('database'));
 *       },
 *       inject: [ConfigService],
 *     },
 *   ],
 *   exports: ['DATABASE_CONNECTION'],
 * })
 * export class DatabaseModule {}
 *
 * // 任何服务都可以注入数据库连接
 * @Injectable()
 * export class OrdersService {
 *   constructor(
 *     @Inject('DATABASE_CONNECTION')
 *     private readonly connection: Connection,
 *   ) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 全局日志模块
 *
 * @Global()
 * @Module({
 *   providers: [LoggerService],
 *   exports: [LoggerService],
 * })
 * export class LoggerModule {}
 *
 * // 所有模块都可以使用日志服务
 * @Injectable()
 * export class PaymentService {
 *   constructor(private readonly logger: LoggerService) {}
 *
 *   processPayment(amount: number) {
 *     this.logger.log(`Processing payment: ${amount}`);
 *     // ...
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 全局缓存模块
 *
 * @Global()
 * @Module({
 *   imports: [
 *     CacheModule.register({
 *       store: redisStore,
 *       host: 'localhost',
 *       port: 6379,
 *     }),
 *   ],
 *   exports: [CacheModule],
 * })
 * export class GlobalCacheModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 动态全局模块
 *
 * @Module({})
 * export class GlobalConfigModule {
 *   static forRoot(options: ConfigOptions): DynamicModule {
 *     return {
 *       module: GlobalConfigModule,
 *       global: true,  // 动态模块也可以设为全局
 *       providers: [
 *         {
 *           provide: CONFIG_OPTIONS,
 *           useValue: options,
 *         },
 *         ConfigService,
 *       ],
 *       exports: [ConfigService],
 *     };
 *   }
 * }
 *
 * // 使用
 * @Module({
 *   imports: [
 *     GlobalConfigModule.forRoot({ envPath: '.env' }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 对比：普通模块 vs 全局模块
 *
 * // ===== 普通模块（需要显式导入）=====
 * @Module({
 *   providers: [UtilsService],
 *   exports: [UtilsService],
 * })
 * export class UtilsModule {}
 *
 * // 每个需要 UtilsService 的模块都必须导入 UtilsModule
 * @Module({
 *   imports: [UtilsModule],  // 必须导入
 *   providers: [UsersService],
 * })
 * export class UsersModule {}
 *
 * @Module({
 *   imports: [UtilsModule],  // 必须导入
 *   providers: [OrdersService],
 * })
 * export class OrdersModule {}
 *
 * // ===== 全局模块（只需导入一次）=====
 * @Global()
 * @Module({
 *   providers: [UtilsService],
 *   exports: [UtilsService],
 * })
 * export class UtilsModule {}
 *
 * // 只需在根模块导入一次
 * @Module({
 *   imports: [UtilsModule],
 * })
 * export class AppModule {}
 *
 * // 其他模块无需导入，直接使用
 * @Module({
 *   providers: [UsersService],  // UsersService 可以直接注入 UtilsService
 * })
 * export class UsersModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 最佳实践：适合全局化的模块
 *
 * // ✅ 适合全局化
 * // - ConfigModule（配置服务）
 * // - LoggerModule（日志服务）
 * // - DatabaseModule（数据库连接）
 * // - CacheModule（缓存服务）
 * // - EventEmitterModule（事件总线）
 *
 * // ❌ 不建议全局化
 * // - UsersModule（业务模块）
 * // - OrdersModule（业务模块）
 * // - ProductsModule（业务模块）
 * // 业务模块应该保持局部作用域，明确依赖关系
 * ```
 */
export function Global(): ClassDecorator {
  return (target: Function) => {
    // 在模块类上标记全局模块元数据
    // NestJS 在构建模块依赖图时会检查此标记
    Reflect.defineMetadata(GLOBAL_MODULE_METADATA, true, target);
  };
}
