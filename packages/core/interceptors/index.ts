/**
 * 拦截器模块入口文件
 *
 * 本模块统一导出拦截器相关的核心类：
 * - InterceptorsConsumer: 拦截器消费者，负责执行拦截器链
 * - InterceptorsContextCreator: 拦截器上下文创建器，负责收集和实例化拦截器
 *
 * @module interceptors
 *
 * @description
 * NestJS 拦截器是一种强大的 AOP（面向切面编程）机制，可以：
 * - 在方法执行前后添加额外的逻辑
 * - 转换方法返回的结果
 * - 转换方法抛出的异常
 * - 扩展基本方法行为
 * - 根据特定条件完全覆盖方法（例如缓存）
 *
 * @example
 * // 创建一个简单的日志拦截器
 * import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
 * import { Observable } from 'rxjs';
 * import { tap } from 'rxjs/operators';
 *
 * @Injectable()
 * export class LoggingInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     console.log('请求开始...');
 *     const now = Date.now();
 *
 *     return next.handle().pipe(
 *       tap(() => console.log(`请求结束... 耗时: ${Date.now() - now}ms`))
 *     );
 *   }
 * }
 *
 * @example
 * // 使用拦截器转换响应数据
 * import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
 * import { Observable } from 'rxjs';
 * import { map } from 'rxjs/operators';
 *
 * @Injectable()
 * export class TransformInterceptor<T> implements NestInterceptor<T, { data: T }> {
 *   intercept(context: ExecutionContext, next: CallHandler<T>): Observable<{ data: T }> {
 *     return next.handle().pipe(
 *       map(data => ({ data, success: true, timestamp: new Date().toISOString() }))
 *     );
 *   }
 * }
 *
 * @example
 * // 在控制器或方法上应用拦截器
 * import { Controller, Get, UseInterceptors } from '@nestjs/common';
 *
 * @Controller('users')
 * @UseInterceptors(LoggingInterceptor) // 应用到整个控制器
 * export class UsersController {
 *   @Get()
 *   @UseInterceptors(TransformInterceptor) // 应用到单个方法
 *   findAll() {
 *     return [{ id: 1, name: '张三' }];
 *   }
 * }
 *
 * @example
 * // 全局注册拦截器
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   app.useGlobalInterceptors(new LoggingInterceptor());
 *   await app.listen(3000);
 * }
 */
export * from './interceptors-consumer';
export * from './interceptors-context-creator';
