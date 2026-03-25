/**
 * @module @nestjs/core/errors/exceptions/invalid-middleware-configuration.exception
 * @description 无效中间件配置异常 - 当模块的 configure 方法配置错误时抛出
 *
 * InvalidMiddlewareConfigurationException 在模块实现 NestModule 接口的
 * configure() 方法中传入无效的中间件配置时被抛出。
 *
 * @remarks
 * 中间件配置规则：
 * - 必须通过 MiddlewareConsumer 的 apply() 方法注册中间件
 * - 必须通过 forRoutes() 方法指定路由
 * - 中间件必须实现 NestMiddleware 接口或是函数
 *
 * @example 错误配置
 * ```typescript
 * @Module({})
 * class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     // ❌ 错误: 无效的配置方式
 *     consumer.apply(null); // 无效的中间件
 *   }
 * }
 * // 抛出: InvalidMiddlewareConfigurationException
 * ```
 *
 * @example 正确配置
 * ```typescript
 * import { MiddlewareConsumer, NestModule, Module } from '@nestjs/common';
 *
 * @Injectable()
 * class LoggerMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     console.log('Request...');
 *     next();
 *   }
 * }
 *
 * @Module({})
 * class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     // ✅ 正确: 完整的中间件配置
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes('*');
 *   }
 * }
 * ```
 */
import { RuntimeException } from './runtime.exception';
import { INVALID_MIDDLEWARE_CONFIGURATION } from '../messages';

/**
 * 无效中间件配置异常类
 *
 * 当模块的 configure() 方法中的中间件配置无效时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 中间件配置的完整流程：
 * 1. apply() - 指定要使用的中间件
 * 2. exclude() - 可选，排除某些路由
 * 3. forRoutes() - 指定中间件应用的路由
 *
 * @example 基本中间件配置
 * ```typescript
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes('*'); // 应用到所有路由
 *   }
 * }
 * ```
 *
 * @example 多个中间件
 * ```typescript
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(CorsMiddleware, HelmetMiddleware, LoggerMiddleware)
 *       .forRoutes('*');
 *   }
 * }
 * ```
 *
 * @example 针对特定路由和方法
 * ```typescript
 * import { RequestMethod } from '@nestjs/common';
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(AuthMiddleware)
 *       .forRoutes(
 *         { path: 'users', method: RequestMethod.GET },
 *         { path: 'users', method: RequestMethod.POST },
 *       );
 *   }
 * }
 * ```
 *
 * @example 排除特定路由
 * ```typescript
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(AuthMiddleware)
 *       .exclude(
 *         { path: 'health', method: RequestMethod.GET },
 *         { path: 'login', method: RequestMethod.POST },
 *       )
 *       .forRoutes('*');
 *   }
 * }
 * ```
 *
 * @example 应用到控制器
 * ```typescript
 * @Module({
 *   controllers: [UserController, ProductController],
 * })
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes(UserController, ProductController);
 *   }
 * }
 * ```
 *
 * @example 函数式中间件
 * ```typescript
 * // 简单的函数式中间件
 * const loggerMiddleware = (req: Request, res: Response, next: NextFunction) => {
 *   console.log(`[${req.method}] ${req.url}`);
 *   next();
 * };
 *
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(loggerMiddleware)
 *       .forRoutes('*');
 *   }
 * }
 * ```
 */
export class InvalidMiddlewareConfigurationException extends RuntimeException {
  /**
   * 创建无效中间件配置异常实例
   *
   * @example
   * ```typescript
   * throw new InvalidMiddlewareConfigurationException();
   * // 消息: "An invalid middleware configuration has been passed inside
   * //        the module 'configure()' method."
   * ```
   */
  constructor() {
    super(INVALID_MIDDLEWARE_CONFIGURATION);
  }
}
