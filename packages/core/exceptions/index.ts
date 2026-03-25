/**
 * 异常处理模块导出入口
 *
 * 本文件是 @nestjs/core 异常处理模块的公共 API 入口点。
 * 它导出了供外部使用的异常过滤器基类。
 *
 * 导出内容：
 * - BaseExceptionFilter：HTTP 场景的基础异常过滤器
 *
 * 使用场景：
 * 当你需要创建自定义的异常过滤器，并希望保留 NestJS 默认的异常处理行为时，
 * 可以继承 BaseExceptionFilter。
 *
 * 使用示例：
 *
 * ```typescript
 * import { Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
 * import { BaseExceptionFilter } from '@nestjs/core';
 *
 * // 示例1：扩展默认异常过滤器，添加自定义日志
 * @Catch()
 * export class LoggingExceptionFilter extends BaseExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     // 添加自定义日志记录
 *     console.log('异常发生时间:', new Date().toISOString());
 *     console.log('异常类型:', exception?.constructor?.name);
 *
 *     // 调用父类处理，保留默认的响应格式
 *     super.catch(exception, host);
 *   }
 * }
 *
 * // 示例2：在 main.ts 中全局注册
 * import { NestFactory, HttpAdapterHost } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 获取 HTTP 适配器
 *   const { httpAdapter } = app.get(HttpAdapterHost);
 *
 *   // 注册全局异常过滤器
 *   app.useGlobalFilters(new LoggingExceptionFilter(httpAdapter));
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 *
 * // 示例3：通过依赖注入注册（推荐方式）
 * import { Module } from '@nestjs/common';
 * import { APP_FILTER } from '@nestjs/core';
 *
 * @Module({
 *   providers: [
 *     {
 *       provide: APP_FILTER,
 *       useClass: LoggingExceptionFilter,
 *     },
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * 注意事项：
 * - 其他内部类（如 ExceptionsHandler、ExternalExceptionFilter 等）不在此导出
 * - 这些内部类由框架内部使用，用户通常不需要直接访问它们
 * - 如果需要处理微服务/WebSocket 异常，请使用 @Catch() 装饰器和 ExceptionFilter 接口
 *
 * @module exceptions
 */
export * from './base-exception-filter';
