/**
 * NestJS Core 核心模块
 *
 * 这是 NestJS 框架的核心包，包含了构建 Nest 应用所需的所有核心功能。
 * 本模块导出了框架的主要组件，包括：
 *
 * - 适配器（Adapters）: HTTP 服务器适配器，如 Express、Fastify 适配器
 * - 应用配置（ApplicationConfig）: 全局应用配置管理
 * - 依赖注入（Injector）: IoC 容器和依赖注入系统
 * - 路由（Router）: HTTP 请求路由系统
 * - 中间件（Middleware）: 中间件处理系统
 * - 异常处理（Exceptions）: 全局异常过滤器
 *
 * @example
 * ```typescript
 * // 创建一个基本的 NestJS 应用
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   // 使用 NestFactory 创建应用实例
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 设置全局前缀
 *   app.setGlobalPrefix('api');
 *
 *   // 使用全局管道
 *   app.useGlobalPipes(new ValidationPipe());
 *
 *   // 启动应用监听端口
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用全局增强器
 * import { APP_GUARD, APP_INTERCEPTOR, APP_PIPE, APP_FILTER } from '@nestjs/core';
 *
 * @Module({
 *   providers: [
 *     // 全局守卫 - 用于身份验证和授权
 *     { provide: APP_GUARD, useClass: AuthGuard },
 *
 *     // 全局拦截器 - 用于日志记录、响应转换等
 *     { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
 *
 *     // 全局管道 - 用于数据验证和转换
 *     { provide: APP_PIPE, useClass: ValidationPipe },
 *
 *     // 全局异常过滤器 - 用于统一异常处理
 *     { provide: APP_FILTER, useClass: HttpExceptionFilter },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @packageDocumentation
 * @module @nestjs/core
 */
import 'reflect-metadata';

export * from './adapters';
export * from './application-config';
export { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from './constants';
export * from './discovery';
export * from './exceptions';
export * from './helpers';
export * from './injector';
export * from './inspector';
export * from './metadata-scanner';
export * from './middleware';
export * from './nest-application';
export * from './nest-application-context';
export { NestFactory } from './nest-factory';
export * from './repl';
export * from './router';
export * from './services';
