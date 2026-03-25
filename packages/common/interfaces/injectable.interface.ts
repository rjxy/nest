/**
 * 可注入类型定义
 *
 * 该类型别名表示可以被 NestJS 依赖注入系统注入的任意值类型。
 * 使用 `unknown` 类型是因为 NestJS 的依赖注入系统可以注入任何类型的值，
 * 包括类实例、工厂函数返回值、常量等。
 *
 * @remarks
 * 在 NestJS 中，以下类型都可以作为可注入的 Provider：
 * - 使用 `@Injectable()` 装饰的类
 * - 值提供者 (useValue)
 * - 工厂提供者 (useFactory)
 * - 类提供者 (useClass)
 * - 现有提供者 (useExisting)
 *
 * @example
 * ```typescript
 * // 类提供者 - 最常见的方式
 * @Injectable()
 * class UserService {
 *   getUsers() {
 *     return ['user1', 'user2'];
 *   }
 * }
 *
 * // 值提供者 - 注入常量或配置对象
 * const configProvider = {
 *   provide: 'APP_CONFIG',
 *   useValue: {
 *     apiUrl: 'https://api.example.com',
 *     timeout: 3000,
 *   },
 * };
 *
 * // 工厂提供者 - 动态创建值
 * const connectionProvider = {
 *   provide: 'DATABASE_CONNECTION',
 *   useFactory: async (configService: ConfigService) => {
 *     const config = configService.get('database');
 *     return await createConnection(config);
 *   },
 *   inject: [ConfigService],
 * };
 *
 * // 类提供者 - 使用不同的类替换
 * const loggerProvider = {
 *   provide: LoggerService,
 *   useClass: process.env.NODE_ENV === 'production'
 *     ? ProductionLoggerService
 *     : DevelopmentLoggerService,
 * };
 *
 * // 现有提供者 - 为现有 Provider 创建别名
 * const aliasProvider = {
 *   provide: 'AliasLogger',
 *   useExisting: LoggerService,
 * };
 *
 * @Module({
 *   providers: [
 *     UserService,
 *     configProvider,
 *     connectionProvider,
 *     loggerProvider,
 *     aliasProvider,
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @see ScopeOptions - 控制 Provider 的作用域和生命周期
 * @see Provider - Provider 配置的完整接口定义
 * @publicApi
 */
export type Injectable = unknown;
