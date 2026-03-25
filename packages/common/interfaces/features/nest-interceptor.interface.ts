import { Observable } from 'rxjs';
import { ExecutionContext } from './execution-context.interface';

/**
 * 调用处理器接口
 *
 * 提供对响应流的访问。在拦截器中，CallHandler 代表路由处理程序的执行。
 * 通过调用 `handle()` 方法，可以获取到路由处理程序返回值的 Observable 流。
 *
 * @typeParam T - 响应数据类型
 *
 * @remarks
 * CallHandler 是拦截器中实现 AOP（面向切面编程）的关键：
 * - 调用 `handle()` 意味着执行路由处理程序
 * - 不调用 `handle()` 则路由处理程序不会执行
 * - 可以在调用前后添加额外的逻辑
 * - 可以转换或完全替换返回的 Observable
 *
 * @example
 * ```typescript
 * // 日志拦截器 - 在请求前后记录日志
 * @Injectable()
 * export class LoggingInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler) {
 *     const request = context.switchToHttp().getRequest();
 *     const now = Date.now();
 *
 *     console.log(`请求开始: ${request.method} ${request.url}`);
 *
 *     return next.handle().pipe(
 *       tap(() => console.log(`请求结束，耗时: ${Date.now() - now}ms`))
 *     );
 *   }
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/interceptors | 拦截器文档}
 * @publicApi
 */
export interface CallHandler<T = any> {
  /**
   * 执行路由处理程序并返回响应流
   *
   * 返回一个 Observable，表示从路由处理程序获取的响应流。
   * 你可以使用 RxJS 操作符来转换这个流。
   *
   * @returns 表示响应流的 Observable
   *
   * @example
   * ```typescript
   * // 直接返回
   * return next.handle();
   *
   * // 转换响应数据
   * return next.handle().pipe(
   *   map(data => ({ data, timestamp: new Date() }))
   * );
   *
   * // 捕获错误
   * return next.handle().pipe(
   *   catchError(err => throwError(() => new CustomException(err)))
   * );
   * ```
   */
  handle(): Observable<T>;
}

/**
 * 拦截器接口
 *
 * 定义拦截器的实现规范。拦截器是 NestJS 中强大的 AOP（面向切面编程）工具，
 * 可以在路由处理程序执行前后添加额外的逻辑。
 *
 * @typeParam T - 输入数据类型（路由处理程序的原始返回值）
 * @typeParam R - 输出数据类型（拦截器处理后的返回值）
 *
 * @remarks
 * 拦截器的常见用途：
 * - 在方法执行前后添加额外逻辑
 * - 转换函数返回的结果
 * - 转换函数抛出的异常
 * - 扩展基本函数行为
 * - 根据特定条件完全覆盖函数（例如缓存）
 *
 * 拦截器执行顺序：
 * 1. 请求进入 → 全局拦截器 → 控制器拦截器 → 方法拦截器
 * 2. 处理程序执行
 * 3. 响应返回 → 方法拦截器 → 控制器拦截器 → 全局拦截器
 *
 * @example
 * ```typescript
 * import {
 *   Injectable,
 *   NestInterceptor,
 *   ExecutionContext,
 *   CallHandler,
 * } from '@nestjs/common';
 * import { Observable } from 'rxjs';
 * import { map, tap, timeout, catchError } from 'rxjs/operators';
 *
 * // 响应转换拦截器 - 统一响应格式
 * @Injectable()
 * export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
 *   intercept(context: ExecutionContext, next: CallHandler<T>): Observable<Response<T>> {
 *     return next.handle().pipe(
 *       map(data => ({
 *         code: 0,
 *         data,
 *         message: 'success',
 *         timestamp: new Date().toISOString(),
 *       })),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 缓存拦截器
 * @Injectable()
 * export class CacheInterceptor implements NestInterceptor {
 *   constructor(private cacheService: CacheService) {}
 *
 *   async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
 *     const request = context.switchToHttp().getRequest();
 *     const cacheKey = `${request.method}:${request.url}`;
 *
 *     // 尝试从缓存获取
 *     const cachedResponse = await this.cacheService.get(cacheKey);
 *     if (cachedResponse) {
 *       return of(cachedResponse);  // 返回缓存的响应
 *     }
 *
 *     // 执行处理程序并缓存结果
 *     return next.handle().pipe(
 *       tap(response => this.cacheService.set(cacheKey, response, 60)),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 超时拦截器
 * @Injectable()
 * export class TimeoutInterceptor implements NestInterceptor {
 *   intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
 *     return next.handle().pipe(
 *       timeout(5000),  // 5秒超时
 *       catchError(err => {
 *         if (err.name === 'TimeoutError') {
 *           throw new RequestTimeoutException('请求超时');
 *         }
 *         throw err;
 *       }),
 *     );
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 使用拦截器
 *
 * // 全局注册
 * app.useGlobalInterceptors(new LoggingInterceptor());
 *
 * // 控制器级别
 * @UseInterceptors(LoggingInterceptor)
 * @Controller('users')
 * export class UsersController {}
 *
 * // 方法级别
 * @UseInterceptors(CacheInterceptor)
 * @Get()
 * findAll() {
 *   return this.usersService.findAll();
 * }
 * ```
 *
 * @see {@link https://docs.nestjs.com/interceptors | 拦截器文档}
 * @see ExecutionContext - 执行上下文接口
 * @see CallHandler - 调用处理器接口
 * @publicApi
 */
export interface NestInterceptor<T = any, R = any> {
  /**
   * 实现自定义拦截器的方法
   *
   * 此方法在路由处理程序执行前被调用，可以：
   * - 在处理程序执行前执行代码
   * - 在处理程序执行后执行代码
   * - 转换返回的结果
   * - 转换抛出的异常
   * - 完全覆盖处理程序的行为
   *
   * @param context - ExecutionContext 对象，提供访问路由处理程序和类的方法
   * @param next - CallHandler 引用，提供对表示响应流的 Observable 的访问
   * @returns 返回 Observable 或 Promise<Observable>，表示处理后的响应流
   *
   * @example
   * ```typescript
   * intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
   *   // 前置逻辑
   *   console.log('处理程序执行前');
   *
   *   return next.handle().pipe(
   *     // 后置逻辑
   *     tap(() => console.log('处理程序执行后')),
   *     // 转换响应
   *     map(data => ({ success: true, data })),
   *   );
   * }
   * ```
   */
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<R> | Promise<Observable<R>>;
}
