/**
 * NestJS 中间件接口模块
 *
 * @description
 * 此模块导出所有与中间件相关的接口和类型定义。
 * 中间件是 NestJS 中用于处理请求和响应的重要组件，
 * 它们在路由处理程序之前执行，可用于日志记录、认证、数据转换等场景。
 *
 * 导出的接口：
 * - {@link MiddlewareConfigProxy} - 中间件配置代理，用于链式配置中间件的排除和应用路由
 * - {@link RouteInfo} - 路由信息，定义路由的路径、方法和版本
 * - {@link MiddlewareConfiguration} - 中间件配置，包含中间件和应用路由的完整配置
 * - {@link MiddlewareConsumer} - 中间件消费者，用于在模块中注册和配置中间件
 * - {@link NestMiddleware} - 中间件接口，定义中间件类必须实现的 use 方法
 *
 * @see https://docs.nestjs.com/middleware
 *
 * @example
 * 完整的中间件使用示例
 * ```typescript
 * import {
 *   Module,
 *   NestModule,
 *   MiddlewareConsumer,
 *   NestMiddleware,
 *   Injectable,
 *   RequestMethod,
 * } from '@nestjs/common';
 * import { Request, Response, NextFunction } from 'express';
 *
 * // 1. 创建中间件类
 * @Injectable()
 * export class LoggerMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     console.log(`[${req.method}] ${req.url}`);
 *     next();
 *   }
 * }
 *
 * // 2. 在模块中配置中间件
 * @Module({})
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .exclude({ path: 'health', method: RequestMethod.GET })
 *       .forRoutes('*');
 *   }
 * }
 * ```
 *
 * @module
 */
export * from './middleware-config-proxy.interface';
export * from './middleware-configuration.interface';
export * from './middleware-consumer.interface';
export * from './nest-middleware.interface';
